import { ast, defineRule, nodeKinds, registerDiagnostic } from "@biomejs/runtime/plugin"

import {
  argumentCall,
  executionCallback,
  functionBinding,
  globalName,
  hasSameSyntax,
  memberName,
  signalDomName,
  unwrap,
} from "./syntax.mjs"

const TIMERS = new Set(["setTimeout", "setInterval", "queueMicrotask", "requestAnimationFrame"])
const CALLS = nodeKinds("JS_CALL_EXPRESSION")
const STATEMENT_LISTS = nodeKinds("JS_STATEMENT_LIST")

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

function suspends(statement) {
  if (statement.kind === "JS_EXPRESSION_STATEMENT") {
    const expression = unwrap(statement.expression)
    return (
      expression?.kind === "JS_AWAIT_EXPRESSION" ||
      (expression?.kind === "JS_ASSIGNMENT_EXPRESSION" &&
        expression.operatorToken === "=" &&
        unwrap(expression.right)?.kind === "JS_AWAIT_EXPRESSION")
    )
  }
  return statement.declaration?.declarators?.some(
    ({ initializer }) => unwrap(initializer?.expression)?.kind === "JS_AWAIT_EXPRESSION",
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

function report(call) {
  registerDiagnostic(
    call,
    "error",
    "Signal DOM's use() requires an active monitor. This deferred callback runs without one. Call use() before scheduling, or read signals with untracked() inside the callback.",
  )
}

function checkAfterAwait(list, callback, model) {
  if (!hasSameSyntax(executionCallback(list, model), callback)) {
    return false
  }
  const statements = list.children()
  const suspension = statements.findIndex(suspends)
  if (suspension === -1) {
    return
  }

  // Visit the earlier statements' nested blocks separately. The later statements
  // already inherit the suspension, including any blocks they contain.
  for (const statement of statements.slice(0, suspension + 1)) {
    statement.walk(STATEMENT_LISTS, (nested) => checkAfterAwait(nested, callback, model))
  }
  for (const statement of statements.slice(suspension + 1)) {
    for (const call of statement.descendants(CALLS)) {
      if (
        signalDomName(call.callee, model) === "use" &&
        hasSameSyntax(executionCallback(call, model), callback)
      ) {
        report(call)
      }
    }
  }
  return false
}

export const noUseInDeferredCallback = defineRule({
  query: ast("JS_CALL_EXPRESSION", "JS_STATEMENT_LIST", { semantic: true }),
  run(node, { model }) {
    if (node.kind === "JS_STATEMENT_LIST") {
      const callback = node.parent?.kind === "JS_FUNCTION_BODY" ? node.parent.parent : undefined
      if (
        callback?.asyncToken !== undefined &&
        !isScheduledCallback(callback, model) &&
        checkAfterAwait(node, callback, model) !== false
      ) {
        node.walk(STATEMENT_LISTS, (nested) => checkAfterAwait(nested, callback, model))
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
