import { ast, defineRule, nodeKinds, registerDiagnostic } from "@biomejs/runtime/plugin"

import { enclosingFunction, hasSameSyntax, isHookRegistration, outerExpression } from "./syntax.mjs"

const CALLS = nodeKinds("JS_CALL_EXPRESSION")
const ORDINARY_NAME = /^[a-z_$][\w$]*$/u
const HOOK_NAME = /^use[A-Z0-9]/u
const LOWERCASE_NAME = /^[a-z]/u
const QUOTED_NAME = /^(?<quote>['"])(?<name>.*)\k<quote>$/u

function functionName(fn) {
  const { parent } = outerExpression(fn)
  if (parent?.kind === "JS_PROPERTY_OBJECT_MEMBER") {
    return parent.name
  }
  if (parent?.kind === "JS_INITIALIZER_CLAUSE") {
    return parent.parent?.id ?? parent.parent?.name
  }
  return fn.kind === "JS_FUNCTION_DECLARATION" ? fn.id : fn.name
}

export const useHookName = defineRule({
  query: ast(
    "JS_FUNCTION_DECLARATION",
    "JS_FUNCTION_EXPRESSION",
    "JS_ARROW_FUNCTION_EXPRESSION",
    "JS_METHOD_OBJECT_MEMBER",
    "JS_METHOD_CLASS_MEMBER",
    { semantic: true },
  ),
  run(fn, { model }) {
    const name = functionName(fn)
    const identifier = name?.text.replace(QUOTED_NAME, "$<name>")
    if (
      identifier === undefined ||
      !ORDINARY_NAME.test(identifier) ||
      HOOK_NAME.test(identifier) ||
      !fn
        .descendants(CALLS)
        .some(
          (call) => hasSameSyntax(enclosingFunction(call), fn) && isHookRegistration(call, model),
        )
    ) {
      return
    }

    const renamed = LOWERCASE_NAME.test(identifier)
      ? `use${identifier[0].toUpperCase()}${identifier.slice(1)}`
      : `useHook${identifier}`
    registerDiagnostic(
      name,
      "error",
      `Rename this helper to ${renamed} because it calls a Signal DOM hook.`,
    )
  },
})
