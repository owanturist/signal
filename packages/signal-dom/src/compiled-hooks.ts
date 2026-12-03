import type { Destructor } from "@owanturist/signal"

import { EffectSlot } from "./effect-slot"
import { runWithMonitor, untrackedMonitor } from "./monitor"
import { getHookOwner, identify, runAsOwner } from "./owner"

function isInitializer<TValue>(initial: TValue | (() => TValue)): initial is () => TValue {
  return typeof initial === "function"
}

function useRef<TValue>(id: string, initial: TValue | (() => TValue)): TValue {
  const owner = getHookOwner("useRef")
  const identity = identify(owner, "ref", id)
  const slot = owner.instance.claim(identity)

  if (slot?.kind === "ref") {
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: this identity stores the TValue supplied as the initial value or returned by its initializer
    return slot.value as TValue
  }

  const value = isInitializer(initial)
    ? runAsOwner({ ...owner, hookCallback: "useRef" }, () =>
        runWithMonitor(untrackedMonitor, initial),
      )
    : initial

  owner.instance.store(identity, { kind: "ref", value })

  return value
}

function useMemo<TValue>(
  id: string,
  factory: () => TValue,
  dependencies: ReadonlyArray<unknown>,
): TValue {
  const owner = getHookOwner("useMemo")

  if (!Array.isArray(dependencies)) {
    throw new Error('The "useMemo" hook requires a dependency array.')
  }

  const identity = identify(owner, "memo", id)
  const slot = owner.instance.claim(identity)

  if (
    slot?.kind === "memo" &&
    dependencies.length === slot.dependencies.length &&
    slot.dependencies.every((previous, index) => Object.is(previous, dependencies[index])) &&
    owner.instance.memoIsCurrent(slot)
  ) {
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: This identity stores its factory's TValue.
    return slot.value as TValue
  }

  const snapshot = Array.from({ length: dependencies.length }, (_, index) => dependencies[index])
  return owner.instance.computeMemo(identity, snapshot, (monitor) =>
    runAsOwner({ ...owner, hookCallback: "useMemo" }, () => runWithMonitor(monitor, factory)),
  )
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
      new EffectSlot(
        listener,
        dependencies,
        owner.instance.scheduler,
        owner.instance.captureError,
        () => owner.instance.context.providers,
      ),
    )
  }
}

export { useEffect, useMemo, useRef }
