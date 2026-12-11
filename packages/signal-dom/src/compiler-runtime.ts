import type { Key } from "./node"
import { runInScope } from "./owner"

/**
 * Custom hook calls evaluate their arguments before entering the hook's scope.
 * This also preserves await/yield in arguments and avoids a pending global identity.
 */
function scopeHook<TArgs extends Array<unknown>, TResult>(
  id: Key,
  hook: (...args: TArgs) => TResult,
): (...args: TArgs) => TResult {
  return (...args) => runInScope(id, () => hook(...args))
}

/**
 * Resolves the receiver and its method once, before evaluating the call's arguments.
 * Scoping a custom hook only affects hooks; it never assigns a key to a returned node.
 */
function scopeMethod(id: Key, receiver: object, property: PropertyKey) {
  const hook = Reflect.get(receiver, property)

  return (...args: Array<unknown>): unknown =>
    runInScope(id, () => Reflect.apply(hook, receiver, args))
}

function setContextDisplayName<TContext extends { displayName?: string }>(
  name: string,
  context: TContext,
): TContext {
  context.displayName = name

  return context
}

export { useEffect, useEvent, useMemo, useRef } from "./compiled-hooks"
export { createLazy as lazy } from "./lazy"
export { createMemo as memo } from "./memo"
export { scopeHook, scopeMethod, setContextDisplayName }
