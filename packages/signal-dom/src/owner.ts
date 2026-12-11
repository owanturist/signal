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
  readonly hookCallback?: "use" | "useRef" | "useMemo"
}

type OwnerContext =
  | null
  | Owner
  | "dom-property"
  | "dom-ref-callback"
  | "effect-listener"
  | "effect-cleanup"
  | "event-handler"
  | "lazy-loader"
  | "memo-comparator"
  | "readable-read"
  | "use-event-callback"

let current: OwnerContext = null

function runAsOwner<TResult>(owner: OwnerContext, execute: () => TResult): TResult {
  const previous = current

  current = previous === "memo-comparator" ? previous : owner

  try {
    return execute()
  } finally {
    current = previous
  }
}

function getOwner(caller: string): Owner {
  if (current === "memo-comparator") {
    throw new Error(`Cannot call "${caller}" inside a "memo" comparator.`)
  }

  if (current === null || typeof current === "string") {
    throw new Error(`Call "${caller}" only while a component renders.`)
  }

  return current
}

function getUseMonitor(): Monitor {
  if (current === "memo-comparator") {
    throw new Error('Cannot call "use" inside a "memo" comparator.')
  }

  if (current === "dom-property") {
    throw new Error('Call "use" in the component body instead of a DOM property binding.')
  }

  if (current === "lazy-loader") {
    throw new Error('Call "use" in the component body instead of a "lazy" loader.')
  }

  if (current === "readable-read") {
    throw new Error(
      'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
    )
  }

  return getActiveMonitor()
}

function runReader<TResult>(reader: (monitor: Monitor) => TResult, monitor: Monitor): TResult {
  if (current === null || typeof current === "string" || current.hookCallback !== undefined) {
    return reader(monitor)
  }

  return runAsOwner({ ...current, hookCallback: "use" }, () => reader(monitor))
}

function getHookOwner(caller: string): Owner {
  if (current === "dom-ref-callback") {
    throw new Error(`Cannot call "${caller}" inside a DOM "ref" callback.`)
  }

  if (current === "effect-listener") {
    throw new Error(`Cannot call "${caller}" inside a "useEffect" listener.`)
  }

  if (current === "effect-cleanup") {
    throw new Error(`Cannot call "${caller}" inside a "useEffect" cleanup.`)
  }

  if (current === "event-handler") {
    throw new Error(`Cannot call "${caller}" inside a JSX event handler.`)
  }

  if (current === "use-event-callback") {
    throw new Error(`Cannot call "${caller}" inside a "useEvent" callback.`)
  }

  const owner = getOwner(caller)

  if (owner.hookCallback === "use") {
    throw new Error(`Cannot call "${caller}" inside a "use" reader callback.`)
  }

  if (owner.hookCallback === "useRef") {
    throw new Error(`Cannot call "${caller}" inside a "useRef" initializer.`)
  }

  if (owner.hookCallback === "useMemo") {
    throw new Error(`Cannot call "${caller}" inside a "useMemo" factory.`)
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
export { getHookOwner, getOwner, getUseMonitor, identify, keyed, runAsOwner, runInScope, runReader }
