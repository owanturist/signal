// biome-ignore lint/style/noExcessiveLinesPerFile: hook and display-name transforms share one AST walk and source editor
import { createHash } from "node:crypto"
import path from "node:path"
import process from "node:process"
import MagicString from "magic-string"
import { type ScopeTracker, walk } from "oxc-walker"
import { type ESTree, type ParseResult, parseSync } from "vite"

import { collectBindings, imported } from "./bindings.ts"

const CUSTOM_HOOK_NAME = /^use[A-Z0-9]/u
const SIGNAL_DOM_MODULE = "@owanturist/signal-dom"
const RUNTIME_MODULE = `${SIGNAL_DOM_MODULE}/compiler-runtime`
const HOOK_ARITY = { useRef: 1, useEffect: 2, useEvent: 1, useMemo: 2 } as const
const HOOK_ARGUMENT = {
  useRef: "an initial value",
  useEffect: "a listener",
  useEvent: "a callback",
  useMemo: "a factory",
}
const MODULE_HASH_LENGTH = 12
const ID_RADIX = 36

interface TransformOptions {
  readonly filename: string
  readonly root?: string
  readonly production?: boolean
}

type CallExpression = ESTree.CallExpression
type Expression = ESTree.Expression
type MemberExpression = ESTree.MemberExpression
type Program = ESTree.Program
type Comment = ParseResult["comments"][number]

type HookName = keyof typeof HOOK_ARITY
type NamedFactory = "createContext" | "lazy" | "memo"
type RuntimeName =
  | HookName
  | "lazy"
  | "memo"
  | "scopeHook"
  | "scopeMethod"
  | "setContextDisplayName"

interface HookEdits {
  readonly source: string
  readonly comments: ReadonlyArray<Comment>
  readonly output: MagicString
  readonly identify: (offset: number) => string
  readonly locate: (offset: number) => string
  readonly helper: (name: RuntimeName) => string
}

function unwrap(expression: Expression): Expression {
  switch (expression.type) {
    case "ParenthesizedExpression":
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSTypeAssertion":
    case "TSNonNullExpression":
    case "TSInstantiationExpression":
      return unwrap(expression.expression)
    default:
      return expression
  }
}

function isHookName(name: string): name is HookName {
  return Object.hasOwn(HOOK_ARITY, name)
}

function memberName(callee: MemberExpression): string | null {
  const { property } = callee

  if (!callee.computed && property.type === "Identifier") {
    return property.name
  }

  return callee.computed && property.type === "Literal" && typeof property.value === "string"
    ? property.value
    : null
}

function memberTarget(callee: MemberExpression, scopes: ScopeTracker) {
  const name = memberName(callee)

  if (name === null) {
    return null
  }

  if (isHookName(name)) {
    const receiver = unwrap(callee.object)
    const binding = receiver.type === "Identifier" ? imported(scopes, receiver.name) : null

    if (binding?.namespace && binding.module === SIGNAL_DOM_MODULE) {
      return { kind: "builtin" as const, name }
    }

    if (name !== "useMemo" && name !== "useEvent") {
      return null
    }
  }

  return CUSTOM_HOOK_NAME.test(name) ? { kind: "method" as const, callee, name } : null
}

function target(call: CallExpression, scopes: ScopeTracker) {
  const callee = unwrap(call.callee)

  if (callee.type === "Identifier") {
    const binding = imported(scopes, callee.name)
    const name = binding?.name ?? callee.name

    if (isHookName(name)) {
      if (binding?.module === SIGNAL_DOM_MODULE) {
        return { kind: "builtin" as const, name }
      }

      if (name !== "useMemo" && name !== "useEvent") {
        return null
      }
    }

    return CUSTOM_HOOK_NAME.test(name) ? { kind: "custom-hook" as const } : null
  }

  return callee.type === "MemberExpression" ? memberTarget(callee, scopes) : null
}

function namedFactory(callee: Expression, scopes: ScopeTracker): NamedFactory | null {
  let name: string | null

  if (callee.type === "Identifier") {
    const binding = imported(scopes, callee.name)

    name = binding?.module === SIGNAL_DOM_MODULE && binding.named ? binding.name : null
  } else if (callee.type === "MemberExpression") {
    const receiver = unwrap(callee.object)
    const binding = receiver.type === "Identifier" ? imported(scopes, receiver.name) : null

    name = binding?.module === SIGNAL_DOM_MODULE && binding.namespace ? memberName(callee) : null
  } else {
    return null
  }

  return name === "createContext" || name === "lazy" || name === "memo" ? name : null
}

function wrapperCallee(callee: Expression): Expression | null {
  switch (callee.type) {
    case "ParenthesizedExpression":
    case "TSNonNullExpression":
    case "TSInstantiationExpression":
      return wrapperCallee(callee.expression)
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSTypeAssertion":
      // A type annotation on the callee describes the public signature.
      return null
    default:
      return callee
  }
}

function nameFactoryResult(
  node: ESTree.VariableDeclarator,
  scopes: ScopeTracker,
  edits: HookEdits,
) {
  if (node.id.type !== "Identifier" || node.init == null) {
    return
  }

  const call = unwrap(node.init)

  if (call.type !== "CallExpression") {
    return
  }

  const factory = namedFactory(unwrap(call.callee), scopes)
  const name = JSON.stringify(node.id.name)

  if (factory === "createContext") {
    edits.output.prependLeft(call.start, `${edits.helper("setContextDisplayName")}(${name}, `)
    edits.output.appendLeft(call.end, ")")
  } else if (factory !== null) {
    const [first] = call.arguments
    const callee = wrapperCallee(call.callee)

    if (first && callee && !call.optional && !hasOptionalChain(call.callee)) {
      const comments = commentsIn(callee.start, callee.end, edits)

      edits.output.overwrite(callee.start, callee.end, `${edits.helper(factory)}${comments}`)
      edits.output.prependLeft(first.start, `${name}, `)
    }
  }
}

function hasOptionalChain(expression: Expression): boolean {
  // Parentheses finish a chain: (hooks?.value).useThing() still makes a normal call.
  if (expression.type === "MemberExpression") {
    return expression.optional || hasOptionalChain(expression.object)
  }

  if (expression.type === "CallExpression") {
    return expression.optional || hasOptionalChain(expression.callee)
  }

  return expression.type === "TSNonNullExpression" && hasOptionalChain(expression.expression)
}

function location(source: string, file: string) {
  const starts = [0]

  for (const match of source.matchAll(/\r\n|[\n\r\u2028\u2029]/gu)) {
    starts.push(match.index + match[0].length)
  }

  return (offset: number): string => {
    let low = 0
    let high = starts.length

    while (low + 1 < high) {
      const middle = Math.floor((low + high) / 2)

      if ((starts[middle] ?? 0) <= offset) {
        low = middle
      } else {
        high = middle
      }
    }

    return `${file}:${low + 1}:${offset - (starts[low] ?? 0) + 1}`
  }
}

function runtimeNames(names: Set<string>) {
  const helpers = new Map<RuntimeName, string>()

  function helper(name: RuntimeName): string {
    const previous = helpers.get(name)

    if (previous) {
      return previous
    }

    const base = `_${name}`
    let alias = base
    let suffix = 2

    while (names.has(alias)) {
      alias = `${base}${suffix}`
      suffix += 1
    }

    names.add(alias)
    helpers.set(name, alias)

    return alias
  }

  return { helpers, helper }
}

function commentsIn(start: number, end: number, edits: HookEdits): string {
  return edits.comments
    .filter((comment) => comment.start >= start && comment.end <= end)
    .map((comment) => `${edits.source.slice(comment.start, comment.end)}\n`)
    .join("")
}

function compileBuiltin(call: CallExpression, name: HookName, edits: HookEdits): void {
  if (call.arguments.length > HOOK_ARITY[name]) {
    const diagnostic =
      name === "useEvent" ? "requires exactly one callback" : "does not accept an explicit identity"
    throw new Error(`${edits.locate(call.start)}: The "${name}" hook ${diagnostic}.`)
  }

  const [first] = call.arguments

  if (!first) {
    throw new Error(
      `${edits.locate(call.start)}: The "${name}" hook requires ${HOOK_ARGUMENT[name]}.`,
    )
  }

  if (name === "useMemo" && call.arguments.length === 1 && first.type !== "SpreadElement") {
    throw new Error(`${edits.locate(call.start)}: The "useMemo" hook requires a dependency array.`)
  }

  const comments = commentsIn(call.callee.start, call.callee.end, edits)
  const id = edits.identify(call.start)

  edits.output.overwrite(call.callee.start, call.callee.end, `${edits.helper(name)}${comments}`)
  // Arguments stay in their original order, including nested calls and spreads.
  edits.output.prependLeft(first.start, `${JSON.stringify(id)}, `)
}

function compileMethod(callee: MemberExpression, name: string, id: string, edits: HookEdits): void {
  const { object } = callee

  if (object.type === "Super") {
    throw new Error(
      `${edits.locate(callee.start)}: Calls to custom hooks through "super" are not supported.`,
    )
  }

  // Edit only the property suffix so transformations inside the receiver survive.
  const comments = commentsIn(object.end, callee.end, edits)

  edits.output.prependLeft(object.start, `${edits.helper("scopeMethod")}(${JSON.stringify(id)}, `)
  edits.output.overwrite(object.end, callee.end, `, ${comments}${JSON.stringify(name)})`)
}

function compileCall(call: CallExpression, scopes: ScopeTracker, edits: HookEdits): void {
  const hook = target(call, scopes)

  if (!hook) {
    return
  }

  if (hook.kind === "builtin") {
    compileBuiltin(call, hook.name, edits)

    return
  }

  const id = edits.identify(call.start)

  if (call.optional || hasOptionalChain(unwrap(call.callee))) {
    throw new Error(
      `${edits.locate(call.start)}: Optional calls to custom hooks are not supported.`,
    )
  }

  if (hook.kind === "custom-hook") {
    edits.output.prependLeft(
      call.callee.start,
      `${edits.helper("scopeHook")}(${JSON.stringify(id)}, `,
    )
    edits.output.appendLeft(call.callee.end, ")")
  } else {
    compileMethod(hook.callee, hook.name, id, edits)
  }
}

function addRuntimeImports(
  output: MagicString,
  program: Program,
  helpers: Map<RuntimeName, string>,
): void {
  let insertion = program.hashbang?.end ?? 0

  for (const statement of program.body) {
    if (statement.type !== "ExpressionStatement" || !statement.directive) {
      break
    }

    insertion = statement.end
  }

  const specifiers = Array.from(helpers, ([name, alias]) => `${name} as ${alias}`).join(", ")

  output.prependLeft(
    insertion,
    `${insertion === 0 ? "" : "\n"}import { ${specifiers} } from "${RUNTIME_MODULE}";\n`,
  )
}

/**
 * Routes built-in hooks through compiler-only entry points, scopes custom hooks,
 * and names contexts and component wrappers from their variable bindings.
 * Oxc supplies the syntax tree; source edits preserve formatting and original mappings.
 * Returns null for unchanged modules.
 */
function transformHooks(source: string, options: TransformOptions) {
  const filename = options.filename.split("?")[0] ?? options.filename
  const root = options.root ?? process.cwd()
  const file = path.relative(root, path.resolve(root, filename)).replaceAll("\\", "/")
  const locate = location(source, file)
  const moduleId = options.production
    ? createHash("sha256").update(file).digest("base64url").slice(0, MODULE_HASH_LENGTH)
    : ""
  let nextId = 0
  const identify = options.production
    ? () => {
        const id = `${moduleId}:${nextId.toString(ID_RADIX)}`
        nextId += 1

        return id
      }
    : locate
  const parsed = parseSync(filename, source, { sourceType: "module" })
  const [error] = parsed.errors

  if (error) {
    throw new SyntaxError(`${locate(error.labels[0]?.start ?? 0)}: ${error.message}`)
  }

  const { program } = parsed
  const { scopes, names } = collectBindings(program)
  const { helpers, helper } = runtimeNames(names)
  const output = new MagicString(source)
  const edits: HookEdits = { source, comments: parsed.comments, output, identify, locate, helper }

  walk(program, {
    scopeTracker: scopes,
    leave(node) {
      if (node.type === "CallExpression") {
        compileCall(node, scopes, edits)
      } else if (node.type === "VariableDeclarator") {
        nameFactoryResult(node, scopes, edits)
      }
    },
  })

  if (helpers.size === 0) {
    return null
  }

  addRuntimeImports(output, program, helpers)

  return {
    code: output.toString(),
    map: output.generateMap({ source: file, includeContent: true, hires: true }),
  }
}

export type { TransformOptions }
export { transformHooks }
