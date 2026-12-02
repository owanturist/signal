import type { Monitor } from "@owanturist/signal"

import type { Instance, Slot } from "./instance"
import { getActiveMonitor } from "./monitor"
import { type Key, isElement } from "./node"

/**
 * The component instance being rendered, with the scope its `use*` calls are identified in.
 */
interface Owner {
  readonly instance: Instance
  readonly scope: Array<Key>
  readonly initializing?: boolean
}

type OwnerContext = null | Owner | "dom-property" | "lazy-loader" | "readable-read"

let current: OwnerContext = null

function runAsOwner<TResult>(owner: OwnerContext, execute: () => TResult): TResult {
  const previous = current

  current = owner

  try {
    return execute()
  } finally {
    current = previous
  }
}

function getOwner(caller: string): Owner {
  if (current === null || typeof current === "string") {
    throw new Error(`${caller} can only be called while a component renders`)
  }

  return current
}

function getUseMonitor(): Monitor {
  if (current === "dom-property") {
    throw new Error(
      "use cannot be called inside a DOM property binding. Read values in the component body, or use the supplied monitor or untracked for signal reads.",
    )
  }

  if (current === "lazy-loader") {
    throw new Error(
      "use cannot be called inside a lazy loader. Return a promise from the loader, or use untracked for signal reads.",
    )
  }

  if (current === "readable-read") {
    throw new Error(
      "use cannot be called inside a signal's read method. Use its supplied monitor instead.",
    )
  }

  return getActiveMonitor()
}

function getHookOwner(caller: string): Owner {
  const owner = getOwner(caller)

  if (owner.initializing) {
    throw new Error(`${caller} cannot be called inside a useRef initializer`)
  }

  return owner
}

function runInScope<TResult>(id: Key, execute: () => TResult): TResult {
  if (current === null || typeof current === "string") {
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
 * Use it for each item of a loop, and around repeated calls of the same custom hook.
 */
function keyed<TResult>(id: Key, execute: () => TResult): TResult {
  const result = runInScope(id, execute)

  // the outermost key wins, so a loop can re-key a node that a custom hook already keyed
  return isElement(result) ? { ...result, key: id } : result
}

/**
 * Builds the identity from outer scopes to the call's own id, with the hook kind last.
 */
function identify(owner: Owner, kind: Slot["kind"], id: string): string {
  return JSON.stringify([...owner.scope, id, kind])
}

export type { Owner }
export { getHookOwner, getOwner, getUseMonitor, identify, keyed, runAsOwner, runInScope }
