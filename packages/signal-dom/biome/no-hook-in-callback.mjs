import { ast, defineRule, nodeKinds, registerDiagnostic } from "@biomejs/runtime/plugin"

import {
  argumentCall,
  enclosingFunction,
  executionCallback,
  functionBinding,
  isHookReference,
  isHookRegistration,
  signalDomName,
  throwAssertionArgument,
  valueExpression,
} from "./syntax.mjs"

const RESTRICTED_CALLBACKS = new Set(["lazy", "use", "useEffect", "useEvent", "useMemo", "useRef"])
const CALLBACK_RESULT = nodeKinds("JS_RETURN_STATEMENT", "JS_ARROW_FUNCTION_EXPRESSION")
const EVENT_PROP = /^on./u
const NATIVE_TAG = /^[a-z]/u

function isNativeCallback(callback) {
  const value = valueExpression(callback).parent
  const attribute = value?.parent?.parent
  const tag = attribute?.parent?.parent

  return (
    value?.kind === "JSX_EXPRESSION_ATTRIBUTE_VALUE" &&
    attribute?.kind === "JSX_ATTRIBUTE" &&
    (attribute.name?.text === "ref" || EVENT_PROP.test(attribute.name?.text ?? "")) &&
    tag?.name?.kind === "JSX_NAME" &&
    NATIVE_TAG.test(tag.name.text)
  )
}

function isEffectListener(callback, model) {
  return signalDomName(argumentCall(callback, 0)?.callee, model) === "useEffect"
}

function isEffectCleanup(callback, model) {
  const expression = valueExpression(callback)
  const { parent } = expression
  const listener = parent?.kind === "JS_RETURN_STATEMENT" ? enclosingFunction(parent) : parent

  return (
    CALLBACK_RESULT.has(parent) &&
    listener !== undefined &&
    (isEffectListener(listener, model) ||
      isPassedTo(listener, model, (reference) => isEffectListener(reference, model)))
  )
}

function isRestrictedCallback(callback, model) {
  return (
    RESTRICTED_CALLBACKS.has(signalDomName(argumentCall(callback, 0)?.callee, model)) ||
    signalDomName(argumentCall(callback, 1)?.callee, model) === "memo" ||
    isEffectCleanup(callback, model) ||
    isNativeCallback(callback)
  )
}

function isPassedTo(callback, model, matches) {
  const binding = functionBinding(callback, model)
  return (
    binding?.allWrites().length === 0 &&
    binding.allReads().some((reference) => matches(reference.syntax().parent))
  )
}

export const noHookInCallback = defineRule({
  query: ast("JS_CALL_EXPRESSION", { semantic: true }),
  run(call, { model }) {
    const argument = throwAssertionArgument(call, model)
    const registration = isHookRegistration(call, model)
      ? call
      : isHookReference(argument, model)
        ? argument
        : undefined
    if (!registration) {
      return
    }

    const callback = executionCallback(call, model)
    if (
      callback !== undefined &&
      (isRestrictedCallback(callback, model) ||
        isPassedTo(callback, model, (reference) => isRestrictedCallback(reference, model)))
    ) {
      registerDiagnostic(
        registration,
        "error",
        "Move this hook registration into component rendering.",
      )
    }
  },
})
