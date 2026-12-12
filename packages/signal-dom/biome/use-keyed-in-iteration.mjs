import { ast, defineRule, nodeKinds, registerDiagnostic } from "@biomejs/runtime/plugin"

import {
  argumentCall,
  enclosingFunction,
  hasSameSyntax,
  isFunction,
  isHookRegistration,
  isKeyedCallback,
  iteratorMethod,
  memberName,
  unwrap,
  valueExpression,
} from "./syntax.mjs"

const FOR_EACH_STATEMENT = nodeKinds("JS_FOR_IN_STATEMENT", "JS_FOR_OF_STATEMENT")
const CALLBACK_RESULT = nodeKinds("JS_RETURN_STATEMENT", "JS_ARROW_FUNCTION_EXPRESSION")
const ARRAY_WRITES = new Set(["push", "unshift"])
const JSX_ITERATORS = new Set(["map", "flatMap"])
const LITERAL_KEYS = nodeKinds("JS_NUMBER_LITERAL_EXPRESSION", "JS_STRING_LITERAL_EXPRESSION")

function hasLiteralKey(callback) {
  const key = unwrap(argumentCall(callback, 1)?.arguments?.args[0])
  return (
    LITERAL_KEYS.has(key) ||
    ((key?.operatorToken === "-" || key?.operatorToken === "+") &&
      unwrap(key.argument)?.kind === "JS_NUMBER_LITERAL_EXPRESSION") ||
    (key?.kind === "JS_TEMPLATE_EXPRESSION" &&
      key.tag === undefined &&
      key.elements.every((element) => element.kind === "JS_TEMPLATE_CHUNK_ELEMENT"))
  )
}

function isRepeated(parent, child) {
  if (FOR_EACH_STATEMENT.has(parent)) {
    return !hasSameSyntax(child, parent.expression)
  }

  switch (parent.kind) {
    case "JS_FOR_STATEMENT":
      return !hasSameSyntax(child, parent.initializer)
    case "JS_WHILE_STATEMENT":
    case "JS_DO_WHILE_STATEMENT":
      return true
    default:
      return false
  }
}

function hasUnkeyedIteration(node, model) {
  let child = node
  for (const parent of node.ancestors()) {
    if (isRepeated(parent, child)) {
      return true
    }

    if (isFunction(parent)) {
      if (!isKeyedCallback(parent, model)) {
        return iteratorMethod(parent) !== undefined
      }

      // A keyed callback scopes hooks. JSX receives the key only as its result.
      if (node.kind === "JS_CALL_EXPRESSION" && !hasLiteralKey(parent)) {
        return false
      }
    }

    child = parent
  }

  return false
}

function returnedBy(expression) {
  const { parent } = expression
  if (CALLBACK_RESULT.has(parent)) {
    return parent.kind === "JS_RETURN_STATEMENT" ? enclosingFunction(parent) : parent
  }
}

function isUnkeyedListItem(node, model) {
  let expression = valueExpression(node)
  let insideArray = false
  let keyed = false
  while (expression !== undefined) {
    if (expression.parent?.kind === "JS_ARRAY_ELEMENT_LIST") {
      insideArray = true
      expression = valueExpression(expression.parent.parent)
    } else {
      if (ARRAY_WRITES.has(memberName(unwrap(argumentCall(expression)?.callee)))) {
        return !keyed
      }
      const callback = returnedBy(expression)
      if (callback === undefined || !isKeyedCallback(callback, model)) {
        return !keyed && callback !== undefined && JSX_ITERATORS.has(iteratorMethod(callback))
      }
      // The outermost key wins for a single JSX result. A key applied to an
      // array leaves the keys of its individual elements alone.
      if (!insideArray) {
        keyed = !hasLiteralKey(callback)
      }
      expression = valueExpression(argumentCall(callback, 1))
    }
  }
  return false
}

export const useKeyedInIteration = defineRule({
  query: ast("JS_CALL_EXPRESSION", "JSX_TAG_EXPRESSION", { semantic: true }),
  run(node, { model }) {
    const needsKey =
      node.kind === "JS_CALL_EXPRESSION"
        ? isHookRegistration(node, model)
        : isUnkeyedListItem(node, model)

    if (needsKey && hasUnkeyedIteration(node, model)) {
      registerDiagnostic(
        node,
        "error",
        "Wrap this iteration's work in keyed() with a stable item ID.",
      )
    }
  },
})
