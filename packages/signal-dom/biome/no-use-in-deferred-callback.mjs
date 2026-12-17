import { ast, defineRule, nodeKinds, registerDiagnostic } from "@biomejs/runtime/plugin"

import {
  argumentCall,
  enclosingFunction,
  executionCallback,
  functionBinding,
  globalName,
  hasSameSyntax,
  isFunction,
  isKeyedCallback,
  iteratorMethod,
  memberName,
  signalDomName,
  throwAssertionArgument,
  unwrap,
} from "./syntax.mjs"

const TIMERS = new Set(["setTimeout", "setInterval", "queueMicrotask", "requestAnimationFrame"])
const AWAITS = nodeKinds("JS_AWAIT_EXPRESSION", "JS_FOR_OF_STATEMENT")
const CLASSES = nodeKinds("JS_CLASS_DECLARATION", "JS_CLASS_EXPRESSION")
const LOOPS = nodeKinds(
  "JS_WHILE_STATEMENT",
  "JS_DO_WHILE_STATEMENT",
  "JS_FOR_STATEMENT",
  "JS_FOR_IN_STATEMENT",
  "JS_FOR_OF_STATEMENT",
)
const DESTRUCTURING = nodeKinds("JS_OBJECT_ASSIGNMENT_PATTERN", "JS_ARRAY_ASSIGNMENT_PATTERN")

function isScheduled(argument, model) {
  const first = unwrap(argumentCall(argument, 0)?.callee)
  if (TIMERS.has(globalName(first, model))) {
    return true
  }

  const method = memberName(first)
  return (
    method === "then" ||
    method === "catch" ||
    method === "finally" ||
    memberName(unwrap(argumentCall(argument, 1)?.callee)) === "then"
  )
}

function isScheduledCallback(callback, model) {
  const binding = functionBinding(callback, model)
  return (
    isScheduled(callback, model) ||
    (binding?.allWrites().length === 0 &&
      binding.allReads().some((reference) => isScheduled(reference.syntax().parent, model)))
  )
}

// Mirrors executionCallback: synchronous iterator, keyed, and throw assertion callbacks
// run inline in the surrounding callback.
function isInlineCallback(callback, model) {
  return (
    callback.asyncToken === undefined &&
    (isKeyedCallback(callback, model) ||
      iteratorMethod(callback) !== undefined ||
      throwAssertionArgument(argumentCall(callback, 0), model) !== undefined)
  )
}

function report(call) {
  registerDiagnostic(
    call,
    "error",
    "Signal DOM's use() requires an active monitor. This deferred callback runs without one. Call use() before scheduling, or read signals with untracked() inside the callback.",
  )
}

// The analysis follows evaluation order through an async callback and reports `use()`
// calls that some path reaches after an `await`. Flow states are `null` when
// unreachable, `false` before any suspension, and `true` once any path may have
// suspended. Nested functions run separately unless they execute inline.
function join(...states) {
  return states.reduce((left, right) => {
    if (left === null) {
      return right
    }
    return right === null ? left : left || right
  })
}

function suspend(state) {
  return state === null ? null : true
}

function labelOf(node) {
  return node?.label?.valueToken?.trim()
}

function silently(flow, run) {
  const { reporting } = flow
  flow.reporting = false
  try {
    return run()
  } finally {
    flow.reporting = reporting
  }
}

function awaitsWithin(flow, node) {
  return node
    .descendants(AWAITS)
    .some(
      (candidate) =>
        (candidate.kind === "JS_AWAIT_EXPRESSION" || candidate.awaitToken !== undefined) &&
        hasSameSyntax(enclosingFunction(candidate), flow.callback),
    )
}

function visitAll(flow, nodes, state) {
  let current = state
  for (const node of nodes) {
    current = visit(flow, node, current)
  }
  return current
}

function withTarget(flow, options, run) {
  const target = { ...options, broken: null, continued: null }
  flow.targets.push(target)
  try {
    return run(target)
  } finally {
    flow.targets.pop()
  }
}

function jumpTarget(flow, label, continues) {
  for (let index = flow.targets.length - 1; index >= 0; index -= 1) {
    const candidate = flow.targets[index]
    if (label !== undefined) {
      if (candidate.labels.includes(label) && (!continues || candidate.loop)) {
        return candidate
      }
    } else if (continues ? candidate.loop : candidate.breakable) {
      return candidate
    }
  }
}

function visitJump(flow, node, state) {
  const continues = node.kind === "JS_CONTINUE_STATEMENT"
  const target = jumpTarget(flow, labelOf(node), continues)
  if (target !== undefined && continues) {
    target.continued = join(target.continued, state)
  } else if (target !== undefined) {
    target.broken = join(target.broken, state)
  }
  return null
}

function visitBranches(flow, node, state) {
  const tested = visit(flow, node.test, state)
  const alternate = node.kind === "JS_IF_STATEMENT" ? node.elseClause?.alternate : node.alternate
  return join(
    visit(flow, node.consequent, tested),
    alternate === undefined ? tested : visit(flow, alternate, tested),
  )
}

function iteration(flow, entry, labels, run) {
  return withTarget(flow, { labels, breakable: true, loop: true }, (target) => {
    const { next, exit } = run(entry, target)
    return { next, exit: join(exit, target.broken) }
  })
}

// One iteration from the loop head returns the state for the next iteration and the
// state after the loop.
function iterate(flow, node, head, labels) {
  switch (node.kind) {
    case "JS_WHILE_STATEMENT":
      return iteration(flow, visit(flow, node.test, head), labels, (tested, target) => ({
        next: join(visit(flow, node.body, tested), target.continued),
        exit: tested,
      }))
    case "JS_DO_WHILE_STATEMENT":
      return iteration(flow, head, labels, (entry, target) => {
        const body = join(visit(flow, node.body, entry), target.continued)
        const tested = visit(flow, node.test, body)
        return { next: tested, exit: tested }
      })
    case "JS_FOR_STATEMENT":
      return iteration(flow, visit(flow, node.test, head), labels, (tested, target) => {
        const body = join(visit(flow, node.body, tested), target.continued)
        return { next: visit(flow, node.update, body), exit: tested }
      })
    default: {
      // Each `for await` step suspends before the body and before leaving the loop.
      const step = node.awaitToken === undefined ? head : suspend(head)
      return iteration(flow, step, labels, (entry, target) => {
        const body = visit(flow, node.body, visit(flow, node.initializer, entry))
        return { next: join(body, target.continued), exit: entry }
      })
    }
  }
}

function visitLoop(flow, node, state, labels) {
  const preamble = node.kind === "JS_FOR_STATEMENT" ? node.initializer : node.expression
  const entry = visit(flow, preamble, state)
  if (entry === null) {
    return null
  }

  // A later iteration may start after an earlier one suspended.
  const head =
    entry ||
    join(
      entry,
      silently(flow, () => iterate(flow, node, entry, labels).next),
    )
  return iterate(flow, node, head, labels).exit
}

function visitLabeled(flow, node, state, labels) {
  const nested = [...labels, labelOf(node)]
  if (LOOPS.has(node.body) || node.body?.kind === "JS_SWITCH_STATEMENT") {
    return visit(flow, node.body, state, nested)
  }
  return withTarget(flow, { labels: nested, breakable: false }, (target) =>
    join(visit(flow, node.body, state), target.broken),
  )
}

function visitSwitch(flow, node, state, labels) {
  let tested = visit(flow, node.discriminant, state)
  return withTarget(flow, { labels, breakable: true }, (target) => {
    let fallthrough = null
    let hasDefault = false
    for (const clause of node.cases) {
      if (clause.kind === "JS_DEFAULT_CLAUSE") {
        hasDefault = true
      } else {
        tested = visit(flow, clause.test, tested)
      }
      fallthrough = visitAll(flow, clause.consequent, join(tested, fallthrough))
    }
    return join(fallthrough, target.broken, hasDefault ? null : tested)
  })
}

function visitTry(flow, node, state) {
  const completed = visit(flow, node.body, state)
  // A catch clause can start from any point in the try block.
  const thrown = awaitsWithin(flow, node.body) ? suspend(state) : state
  const handler = node.catchClause?.body
  const caught = handler === undefined ? null : visit(flow, handler, thrown)
  const finalizer = node.finallyClause?.body
  if (finalizer === undefined) {
    return join(completed, caught)
  }

  // The finally clause also runs after throws and early exits.
  const handlerThrown =
    handler !== undefined && awaitsWithin(flow, handler) ? suspend(thrown) : thrown
  visit(flow, finalizer, join(completed, caught, thrown, handlerThrown))
  const normal = join(completed, caught)
  return normal === null ? null : silently(flow, () => visit(flow, finalizer, normal))
}

function visitCall(flow, node, state) {
  const after = visitAll(flow, node.children(), state)
  if (after === true && flow.reporting && signalDomName(node.callee, flow.model) === "use") {
    report(node)
  }
  return after
}

function visitFunction(flow, node, state) {
  if (isInlineCallback(node, flow.model)) {
    const { targets } = flow
    flow.targets = []
    visit(flow, node.body, state)
    flow.targets = targets
  }
  return state
}

const VISITORS = {
  JS_AWAIT_EXPRESSION: (flow, node, state) => suspend(visit(flow, node.argument, state)),
  JS_CALL_EXPRESSION: visitCall,
  JS_CONDITIONAL_EXPRESSION: visitBranches,
  JS_IF_STATEMENT: visitBranches,
  // Destructuring defaults run after the initializer.
  JS_VARIABLE_DECLARATOR: (flow, node, state) =>
    visit(flow, node.id, visit(flow, node.initializer, state)),
  JS_ASSIGNMENT_EXPRESSION: (flow, node, state) =>
    DESTRUCTURING.has(node.left)
      ? visit(flow, node.left, visit(flow, node.right, state))
      : visitAll(flow, node.children(), state),
  JS_RETURN_STATEMENT: (flow, node, state) => {
    visit(flow, node.argument, state)
    return null
  },
  JS_THROW_STATEMENT: (flow, node, state) => {
    visit(flow, node.argument, state)
    return null
  },
  JS_BREAK_STATEMENT: visitJump,
  JS_CONTINUE_STATEMENT: visitJump,
  JS_LABELED_STATEMENT: visitLabeled,
  JS_SWITCH_STATEMENT: visitSwitch,
  JS_TRY_STATEMENT: visitTry,
  JS_TRY_FINALLY_STATEMENT: visitTry,
}

function visit(flow, node, state, labels = []) {
  if (node === undefined || state === null || CLASSES.has(node)) {
    return state
  }
  if (isFunction(node)) {
    return visitFunction(flow, node, state)
  }
  if (LOOPS.has(node)) {
    return visitLoop(flow, node, state, labels)
  }
  const visitor = VISITORS[node.kind]
  return visitor === undefined
    ? visitAll(flow, node.children(), state)
    : visitor(flow, node, state, labels)
}

export const noUseInDeferredCallback = defineRule({
  query: ast(
    "JS_CALL_EXPRESSION",
    "JS_ARROW_FUNCTION_EXPRESSION",
    "JS_FUNCTION_DECLARATION",
    "JS_FUNCTION_EXPRESSION",
    "JS_FUNCTION_EXPORT_DEFAULT_DECLARATION",
    "JS_METHOD_OBJECT_MEMBER",
    "JS_METHOD_CLASS_MEMBER",
    { semantic: true },
  ),
  run(node, { model }) {
    if (node.kind !== "JS_CALL_EXPRESSION") {
      if (node.asyncToken !== undefined && !isScheduledCallback(node, model)) {
        visit({ callback: node, model, reporting: true, targets: [] }, node.body, false)
      }
      return
    }

    if (signalDomName(node.callee, model) === "use") {
      const callback = executionCallback(node, model)
      if (callback !== undefined && isScheduledCallback(callback, model)) {
        report(node)
      }
    }
  },
})
