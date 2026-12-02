import type { Destructor, Monitor } from "@owanturist/signal"

import { EffectSlot } from "./effect-slot"
import { runWithMonitor, untrackedMonitor } from "./monitor"
import { getHookOwner, identify, runAsOwner } from "./owner"

function isInitializer<TValue>(
  initial: TValue | ((monitor: Monitor) => TValue),
): initial is (monitor: Monitor) => TValue {
  return typeof initial === "function"
}

function useRef<TValue>(id: string, initial: TValue | ((monitor: Monitor) => TValue)): TValue {
  const owner = getHookOwner("useRef")
  const identity = identify(owner, "ref", id)
  const slot = owner.instance.claim(identity)

  if (slot?.kind === "ref") {
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: this identity stores the TValue supplied as the initial value or returned by its initializer
    return slot.value as TValue
  }

  const value = isInitializer(initial)
    ? runAsOwner({ ...owner, initializing: true }, () =>
        runWithMonitor(untrackedMonitor, () => initial(untrackedMonitor)),
      )
    : initial

  owner.instance.store(identity, { kind: "ref", value })

  return value
}

function useEffect(
  id: string,
  listener: () => Destructor,
  dependencies?: ReadonlyArray<unknown>,
): void {
  const owner = getHookOwner("useEffect")
  const identity = identify(owner, "effect", id)
  const slot = owner.instance.claim(identity)

  if (slot?.kind === "effect") {
    owner.instance.updateEffect(slot, listener, dependencies)
  } else {
    owner.instance.store(
      identity,
      new EffectSlot(listener, dependencies, owner.instance.scheduler, owner.instance.captureError),
    )
  }
}

export { useEffect, useRef }
