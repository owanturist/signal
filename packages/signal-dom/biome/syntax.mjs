import { nodeKinds } from "@biomejs/runtime/plugin"

const SIGNAL_DOM = "@owanturist/signal-dom"
const HOOK_NAME = /^use[A-Z0-9]/u
const RESERVED_HOOKS = new Set(["useEffect", "useRef"])
const THROW_MATCHERS = new Set(["toThrow", "toThrowError"])
const FUNCTIONS = nodeKinds(
  "JS_ARROW_FUNCTION_EXPRESSION",
  "JS_FUNCTION_DECLARATION",
  "JS_FUNCTION_EXPRESSION",
  "JS_FUNCTION_EXPORT_DEFAULT_DECLARATION",
  "JS_METHOD_OBJECT_MEMBER",
  "JS_METHOD_CLASS_MEMBER",
  "JS_CONSTRUCTOR_CLASS_MEMBER",
  "JS_GETTER_OBJECT_MEMBER",
  "JS_SETTER_OBJECT_MEMBER",
  "JS_GETTER_CLASS_MEMBER",
  "JS_SETTER_CLASS_MEMBER",
)
const WRAPPERS = nodeKinds(
  "JS_PARENTHESIZED_EXPRESSION",
  "TS_AS_EXPRESSION",
  "TS_SATISFIES_EXPRESSION",
  "TS_TYPE_ASSERTION_EXPRESSION",
  "TS_NON_NULL_ASSERTION_EXPRESSION",
  "TS_INSTANTIATION_EXPRESSION",
)
const ITERATORS = new Set([
  "every",
  "filter",
  "find",
  "findIndex",
  "findLast",
  "findLastIndex",
  "flatMap",
  "forEach",
  "map",
  "reduce",
  "reduceRight",
  "some",
])

function importOf(expression, model) {
  const reference = unwrap(expression)
  const member = memberName(reference)
  const binding = bindingOf(member === undefined ? reference : unwrap(reference.object), model)
  if (!binding?.isImported()) {
    return
  }

  const specifier = binding.syntax().parent
  const declaration = specifier?.ancestors().find((node) => node.kind === "JS_IMPORT")
  const source = declaration?.importClause?.source?.valueToken?.slice(1, -1)

  switch (specifier.kind) {
    case "JS_NAMESPACE_IMPORT_SPECIFIER":
      return { source, name: member }
    case "JS_NAMED_IMPORT_SPECIFIER":
      return member === undefined ? { source, name: specifier.name?.text } : undefined
    case "JS_SHORTHAND_NAMED_IMPORT_SPECIFIER":
      return member === undefined ? { source, name: specifier.localName?.text } : undefined
    default:
      return undefined
  }
}

export function isFunction(node) {
  return FUNCTIONS.has(node)
}

export function enclosingFunction(node) {
  return node.ancestors().find(isFunction)
}

export function unwrap(expression) {
  let value = expression
  while (WRAPPERS.has(value)) {
    const { expression: inner } = value
    value = inner
  }

  return value
}

export function outerExpression(node) {
  let expression = node
  while (WRAPPERS.has(expression.parent)) {
    expression = expression.parent
  }

  return expression
}

// Biome creates separate handles for the same syntax when navigating the tree.
export function hasSameSyntax(left, right) {
  return left !== undefined && left.kind === right?.kind && left.text === right.text
}

export function memberName(expression) {
  const member = expression?.member

  if (expression?.kind === "JS_STATIC_MEMBER_EXPRESSION") {
    return member?.text
  }

  if (member?.kind === "JS_STRING_LITERAL_EXPRESSION") {
    return member.valueToken?.slice(1, -1)
  }
}

export function bindingOf(expression, model) {
  if (expression?.kind === "JS_IDENTIFIER_EXPRESSION" && expression.name !== undefined) {
    return model.binding(expression.name)
  }
}

export function functionBinding(callback, model) {
  const wrapper = outerExpression(callback).parent
  const id = wrapper?.kind === "JS_INITIALIZER_CLAUSE" ? wrapper.parent?.id : callback.id
  if (id?.kind === "JS_IDENTIFIER_BINDING") {
    return model.asBinding(id)
  }
}

export function importedName(expression, model, source) {
  const reference = importOf(expression, model)
  return reference?.source === source ? reference?.name : undefined
}

export function signalDomName(expression, model) {
  return importedName(expression, model, SIGNAL_DOM)
}

export function isHookReference(expression, model) {
  const callee = unwrap(expression)
  const imported = importOf(callee, model)
  if (imported?.source === SIGNAL_DOM) {
    return HOOK_NAME.test(imported.name ?? "")
  }

  const name = imported?.name ?? callee?.name?.text ?? memberName(callee)
  return name !== undefined && HOOK_NAME.test(name) && !RESERVED_HOOKS.has(name)
}

export function isHookRegistration(call, model) {
  return isHookReference(call.callee, model)
}

export function argumentCall(argument, index) {
  if (argument === undefined) {
    return
  }
  const expression = valueExpression(argument)
  const list = expression.parent
  const call = list?.parent?.parent
  const args = call?.arguments?.args

  if (
    list?.kind === "JS_CALL_ARGUMENT_LIST" &&
    call?.kind === "JS_CALL_EXPRESSION" &&
    (index === undefined || hasSameSyntax(expression, args?.[index]))
  ) {
    return call
  }
}

export function iteratorMethod(callback) {
  const method = memberName(unwrap(argumentCall(callback, 0)?.callee))
  return ITERATORS.has(method) ? method : undefined
}

export function isKeyedCallback(callback, model) {
  return signalDomName(argumentCall(callback, 1)?.callee, model) === "keyed"
}

// Throw assertions invoke their argument synchronously in the surrounding context.
export function throwAssertionArgument(call, model) {
  const match = call?.parent
  if (
    match?.parent?.kind === "JS_CALL_EXPRESSION" &&
    THROW_MATCHERS.has(memberName(match)) &&
    (globalName(call.callee, model) === "expect" ||
      importedName(call.callee, model, "vitest") === "expect")
  ) {
    return call.arguments?.args[0]
  }
}

export function executionCallback(node, model) {
  return node
    .ancestors()
    .find(
      (parent) =>
        isFunction(parent) &&
        (parent.asyncToken !== undefined ||
          (!isKeyedCallback(parent, model) &&
            iteratorMethod(parent) === undefined &&
            throwAssertionArgument(argumentCall(parent, 0), model) === undefined)),
    )
}

export function globalName(expression, model) {
  const reference = unwrap(expression)
  if (reference?.kind === "JS_IDENTIFIER_EXPRESSION") {
    return bindingOf(reference, model) === undefined ? reference.name?.text : undefined
  }

  const member = memberName(reference)
  const object = unwrap(reference?.object)
  if (
    member !== undefined &&
    object?.kind === "JS_IDENTIFIER_EXPRESSION" &&
    (object.name?.text === "globalThis" || object.name?.text === "window") &&
    bindingOf(object, model) === undefined
  ) {
    return member
  }
}

export function valueExpression(node) {
  let expression = outerExpression(node)

  while (
    (expression.parent?.kind === "JS_LOGICAL_EXPRESSION" &&
      (expression.parent.operatorToken !== "&&" ||
        !hasSameSyntax(expression, expression.parent.left))) ||
    (expression.parent?.kind === "JS_CONDITIONAL_EXPRESSION" &&
      !hasSameSyntax(expression, expression.parent.test))
  ) {
    expression = outerExpression(expression.parent)
  }

  return expression
}
