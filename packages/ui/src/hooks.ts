import type { Destructor, Monitor } from "@owanturist/signal"

import { EffectSlot } from "./effect-slot"
import type { Key } from "./node"
import { getOwner, identify } from "./owner"
import { read, runWithMonitor } from "./read"

function isInitializer<TValue>(
  initial: TValue | ((monitor: Monitor) => TValue),
): initial is (monitor: Monitor) => TValue {
  return typeof initial === "function"
}

/**
 * Retains the initial value directly while renders keep calling this id.
 * A function is called once with an untracked monitor to initialize the value.
 * Wrap a function in an initializer to retain it.
 * The first render that doesn't call this id drops the value.
 */
function useRef<TValue>(initial: TValue | ((monitor: Monitor) => TValue), id: Key): TValue {
  const owner = getOwner("useRef")
  const identity = identify(owner, "ref", id)
  const slot = owner.instance.claim(identity)

  if (slot?.kind === "ref") {
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: this identity stores the TValue supplied as the initial value or returned by its initializer
    return slot.value as TValue
  }

  const value = isInitializer(initial) ? runWithMonitor(null, () => read(initial)) : initial

  owner.instance.store(identity, { kind: "ref", value })

  return value
}

/**
 * Runs `listener()` after the first commit, then when a dependency changes by Object.is
 * or a signal read through `read` changes. An empty array skips render-driven re-runs;
 * undefined runs after every render. Re-runs wait for pending renders, use the latest closure,
 * and clean up the previous run first.
 * The first render that doesn't call this id disposes it.
 */
function useEffect(
  listener: () => Destructor,
  dependencies: ReadonlyArray<unknown> | undefined,
  id: Key,
): void {
  const owner = getOwner("useEffect")
  const identity = identify(owner, "effect", id)
  const slot = owner.instance.claim(identity)

  if (slot?.kind === "effect") {
    slot.listener = listener
    slot.dependencies = dependencies
  } else {
    owner.instance.store(identity, new EffectSlot(listener, dependencies, owner.instance.scheduler))
  }
}

export { useEffect, useRef }
