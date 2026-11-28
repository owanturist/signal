import type { Monitor } from "@owanturist/signal"

import type { Instance, Slot } from "./instance"
import { type Key, isVNode } from "./node"

/**
 * The component instance being rendered, with the scope its `use*` calls are identified in.
 */
interface Owner {
  readonly instance: Instance
  readonly monitor: Monitor
  readonly scope: Array<Key>
}

let current: null | Owner = null

function runAsOwner<TResult>(owner: Owner, execute: () => TResult): TResult {
  const previous = current

  current = owner

  try {
    return execute()
  } finally {
    current = previous
  }
}

function getOwner(caller: string): Owner {
  if (current === null) {
    throw new Error(`${caller} can only be called while a component renders`)
  }

  return current
}

function runInScope<TResult>(id: Key, execute: () => TResult): TResult {
  if (current === null) {
    // outside a render there are no `use*` identities to scope, only a node to key
    return execute()
  }

  const { scope } = current

  scope.push(id)

  try {
    return execute()
  } finally {
    scope.pop()
  }
}

/**
 * Runs `execute` in a scope named `id`, so the `use*` calls inside it get their own identities,
 * and keys the node it returns among its siblings.
 * Use it for each item of a loop, and around repeated calls of the same helper.
 */
function key<TResult>(id: Key, execute: () => TResult): TResult {
  const result = runInScope(id, execute)

  // the outermost key wins, so a loop can re-key a node that a helper already keyed
  return isVNode(result) ? { ...result, key: id } : result
}

/**
 * Builds the identity from outer scopes to the call's own id, with the hook kind last.
 */
function identify(owner: Owner, kind: Slot["kind"], id: Key): string {
  return JSON.stringify([...owner.scope, id, kind])
}

export type { Owner }
export { getOwner, identify, key, runAsOwner }
