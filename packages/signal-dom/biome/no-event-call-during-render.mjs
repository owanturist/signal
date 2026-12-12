import { ast, defineRule, nodeKinds, registerDiagnostic } from "@biomejs/runtime/plugin"

import {
  argumentCall,
  bindingOf,
  enclosingFunction,
  executionCallback,
  functionBinding,
  hasSameSyntax,
  isHookReference,
  memberName,
  outerExpression,
  signalDomName,
  throwAssertionArgument,
  unwrap,
  valueExpression,
} from "./syntax.mjs"

const RENDER_FUNCTION = /^(?:[A-Z]|use[A-Z0-9])/u
const RENDER_CALLBACK_HOOKS = new Set(["use", "useMemo", "useRef"])
const NATIVE_TAG = /^[a-z]/u
const EVENT_PROP = /^on./u
const RETURNS = nodeKinds("JS_RETURN_STATEMENT")

function returnsUseEvent(callee, model) {
  if (signalDomName(callee, model) === "useEvent") {
    return true
  }
  if (!isHookReference(callee, model)) {
    return false
  }

  const binding = bindingOf(callee, model)
  if (binding?.allWrites().length !== 0) {
    return false
  }

  const declaration = binding.syntax().parent
  const callback = unwrap(declaration?.initializer?.expression) ?? declaration
  const body = callback?.body
  const statements = body?.statements
  const last = statements?.at(-1)
  if (
    statements !== undefined &&
    (last?.kind !== "JS_RETURN_STATEMENT" ||
      body.descendants(RETURNS).filter((node) => hasSameSyntax(enclosingFunction(node), callback))
        .length !== 1)
  ) {
    return false
  }

  const result = unwrap(last?.argument ?? body)
  const source = result?.kind === "JS_CALL_EXPRESSION" ? result : eventSource(result, model)
  return source?.kind === "JS_CALL_EXPRESSION" && signalDomName(source.callee, model) === "useEvent"
}

function nativeBindingAttribute(expression) {
  const value = valueExpression(expression).parent
  const attribute = value?.parent?.parent
  const tag = attribute?.parent?.parent
  const name = attribute?.name?.text

  return (
    value?.kind === "JSX_EXPRESSION_ATTRIBUTE_VALUE" &&
    attribute?.kind === "JSX_ATTRIBUTE" &&
    tag?.name?.kind === "JSX_NAME" &&
    NATIVE_TAG.test(tag.name.text) &&
    name !== "key" &&
    name !== "ref" &&
    !EVENT_PROP.test(name)
  )
}

function isDomBindingReader(owner, model) {
  const property = owner.kind === "JS_METHOD_OBJECT_MEMBER" ? owner : outerExpression(owner).parent
  const object = property?.parent?.parent
  if (property?.name?.text !== "read" || object?.kind !== "JS_OBJECT_EXPRESSION") {
    return false
  }

  const wrapper = outerExpression(object).parent
  const id = wrapper?.kind === "JS_INITIALIZER_CLAUSE" ? wrapper.parent?.id : undefined
  const binding = id?.kind === "JS_IDENTIFIER_BINDING" ? model.asBinding(id) : undefined
  return (
    nativeBindingAttribute(object) ||
    (binding?.allWrites().length === 0 &&
      binding.allReads().some((reference) => nativeBindingAttribute(reference.syntax().parent)))
  )
}

function isRenderCallback(callback, model, followHelper) {
  const first = argumentCall(callback, 0)
  const name = signalDomName(first?.callee, model)
  return (
    name === "memo" ||
    signalDomName(argumentCall(callback, 1)?.callee, model) === "memo" ||
    (RENDER_CALLBACK_HOOKS.has(name) && isRenderCall(first, model, followHelper))
  )
}

function isEffectReference(reference, model) {
  if (signalDomName(argumentCall(reference, 0)?.callee, model) === "useEffect") {
    return true
  }

  const list = reference.parent
  const effect = list?.kind === "JS_ARRAY_ELEMENT_LIST" ? argumentCall(list.parent, 1) : undefined
  return (
    signalDomName(effect?.callee, model) === "useEffect" &&
    hasSameSyntax(reference, unwrap(effect.arguments.args[0]))
  )
}

function isRenderCall(call, model, followHelper = true) {
  const owner = executionCallback(call, model)
  if (owner === undefined) {
    return false
  }

  if (isRenderCallback(owner, model, followHelper) || isDomBindingReader(owner, model)) {
    return true
  }

  const binding = functionBinding(owner, model)
  const references =
    binding?.allWrites().length === 0
      ? binding.allReads().map((reference) => outerExpression(reference.syntax().parent))
      : []

  if (
    followHelper &&
    references.some((reference) => {
      const use = reference.parent
      return (
        isRenderCallback(reference, model, false) ||
        (use?.kind === "JS_CALL_EXPRESSION" &&
          hasSameSyntax(reference, use.callee) &&
          isRenderCall(use, model, false))
      )
    })
  ) {
    return true
  }

  if (
    references.length > 0 &&
    references.every((reference) => isEffectReference(reference, model))
  ) {
    return false
  }

  const wrapper = outerExpression(owner).parent
  const name = wrapper?.kind === "JS_INITIALIZER_CLAUSE" ? wrapper.parent?.id?.text : owner.id?.text
  return (
    RENDER_FUNCTION.test(name ?? "") ||
    owner.kind === "JS_FUNCTION_EXPORT_DEFAULT_DECLARATION" ||
    wrapper?.kind === "JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE"
  )
}

function eventSource(expression, model) {
  const binding = bindingOf(expression, model)
  const declaration = binding?.syntax().parent
  if (declaration?.kind !== "JS_VARIABLE_DECLARATOR") {
    return false
  }

  const writes = binding.allWrites()
  const assignment = declaration.initializer === undefined ? writes[0]?.syntax().parent : undefined
  const source =
    writes.length === 0
      ? declaration.initializer?.expression
      : writes.length === 1 && assignment?.operatorToken === "="
        ? assignment.right
        : undefined
  return unwrap(source)
}

function isUseEventResult(expression, model) {
  const source =
    expression?.kind === "JS_CALL_EXPRESSION" ? expression : eventSource(expression, model)
  const result = source?.kind === "JS_CALL_EXPRESSION" ? source : eventSource(source, model)
  return result?.kind === "JS_CALL_EXPRESSION" && returnsUseEvent(unwrap(result.callee), model)
}

export const noEventCallDuringRender = defineRule({
  query: ast("JS_CALL_EXPRESSION", { semantic: true }),
  run(call, { model }) {
    const argument = throwAssertionArgument(call, model)
    const callee = unwrap(call.callee)
    const invokes = memberName(callee)
    const target = argument ?? (invokes === "call" || invokes === "apply" ? callee.object : callee)
    if (isUseEventResult(unwrap(target), model) && isRenderCall(call, model)) {
      registerDiagnostic(
        argument ?? call,
        "error",
        "Call this useEvent callback after rendering, such as from an effect or event handler.",
      )
    }
  },
})
