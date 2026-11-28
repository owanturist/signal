import { type Destructor, type Monitor, type ReadableSignal, untracked } from "@owanturist/signal"

import { EffectSlot } from "./effect-slot"
import type { Key } from "./node"
import { getOwner, identify } from "./owner"

/**
 * Reads a signal in the current render. A later write to it re-renders the component.
 * Needs no id: dependencies are tracked again on every render, so it works in any branch.
 */
function read<TValue>(signal: ReadableSignal<TValue>): TValue {
  return signal.read(getOwner("read").monitor)
}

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

  const value = isInitializer(initial) ? untracked(initial) : initial

  owner.instance.store(identity, { kind: "ref", value })

  return value
}

/**
 * Runs `listener(monitor)` after the first commit, then when a dependency changes by Object.is
 * or a signal read with the monitor changes. An empty array skips render-driven re-runs;
 * undefined runs after every render. Re-runs wait for pending renders, use the latest closure,
 * and clean up the previous run first.
 * The first render that doesn't call this id disposes it.
 */
function useEffect(
  listener: (monitor: Monitor) => Destructor,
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

export { read, useEffect, useRef }
