import type { ReadableSignal } from "@owanturist/signal"

function isReadableSignal(value: unknown): value is ReadableSignal<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "read" in value &&
    typeof value.read === "function"
  )
}

export { isReadableSignal }
