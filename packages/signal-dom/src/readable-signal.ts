import type { Monitor, ReadableSignal } from "@owanturist/signal"

import { runWithMonitor } from "./monitor"
import { runAsOwner } from "./owner"

function isReadableSignal(value: unknown): value is ReadableSignal<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "read" in value &&
    typeof value.read === "function"
  )
}

function readSignal<TValue>(
  signal: ReadableSignal<TValue>,
  monitor: Monitor,
  context: "readable-read" | "dom-property" = "readable-read",
): TValue {
  return runAsOwner(context, () => runWithMonitor(null, () => signal.read(monitor)))
}

export { isReadableSignal, readSignal }
