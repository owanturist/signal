import { ast, defineRule, nodeKinds, registerDiagnostic } from "@biomejs/runtime/plugin"

import { globalName, memberName, signalDomName, unwrap } from "./syntax.mjs"

const PROMISE_FACTORIES = new Set(["all", "allSettled", "any", "race", "reject", "try"])
const PROMISE_METHODS = new Set(["then", "catch", "finally"])
const PRIMITIVE_OPERATORS = new Set(["+", "-", "!", "~", "typeof", "void"])
const NON_PROMISE_LITERALS = nodeKinds(
  "JS_BIGINT_LITERAL_EXPRESSION",
  "JS_BOOLEAN_LITERAL_EXPRESSION",
  "JS_NULL_LITERAL_EXPRESSION",
  "JS_NUMBER_LITERAL_EXPRESSION",
  "JS_STRING_LITERAL_EXPRESSION",
  "JS_ARRAY_EXPRESSION",
  "JS_OBJECT_EXPRESSION",
)

function isKnownNonPromise(expression, model) {
  const value = unwrap(expression)
  return (
    NON_PROMISE_LITERALS.has(value) ||
    globalName(value, model) === "undefined" ||
    (value?.kind === "JS_TEMPLATE_EXPRESSION" && value.tag === undefined) ||
    (value?.kind === "JS_UNARY_EXPRESSION" && PRIMITIVE_OPERATORS.has(value.operatorToken))
  )
}

function createsPromise(call, callee, model) {
  const method = memberName(callee)
  if (globalName(callee?.object, model) !== "Promise") {
    return (
      globalName(callee, model) === "fetch" ||
      (PROMISE_METHODS.has(method) && isFreshPromise(callee.object, model))
    )
  }

  const args = call.arguments?.args
  return (
    PROMISE_FACTORIES.has(method) ||
    (method === "resolve" && (args?.length === 0 || isKnownNonPromise(args?.[0], model)))
  )
}

function isFreshPromise(expression, model) {
  const source = unwrap(expression)
  const callee = unwrap(source?.callee)

  if (source?.kind === "JS_NEW_EXPRESSION") {
    return globalName(callee, model) === "Promise"
  }

  return source?.kind === "JS_CALL_EXPRESSION" && createsPromise(source, callee, model)
}

export const noFreshPromiseInUse = defineRule({
  query: ast("JS_CALL_EXPRESSION", { semantic: true }),
  run(call, { model }) {
    const source = call.arguments?.args[0]
    if (signalDomName(call.callee, model) === "use" && isFreshPromise(source, model)) {
      registerDiagnostic(
        source,
        "warning",
        "Pass a cached promise to use() so render retries can reuse it.",
      )
    }
  },
})
