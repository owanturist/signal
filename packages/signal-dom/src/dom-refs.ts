import type { WritableSignal } from "@owanturist/signal"

import { runWithMonitor, untrackedMonitor } from "./monitor"
import { runAsOwner } from "./owner"

/**
 * Receives the DOM element before effects run, and null when detached or replaced.
 * A writable signal is shorthand for a callback that writes the received value.
 * Callback signal reads through `use` are untracked.
 */
type Ref<TElement extends Element = Element> =
  | WritableSignal<TElement | null>
  | ((element: TElement | null) => void)

function isRef(value: unknown): value is Ref {
  return (
    typeof value === "function" ||
    (typeof value === "object" &&
      value !== null &&
      "write" in value &&
      typeof value.write === "function")
  )
}

function validateRef(ref: unknown): void {
  if (ref != null && !isRef(ref)) {
    throw new TypeError("ref must be a writable signal or a callback.")
  }
}

function writeRef(ref: unknown, element: Element | null): void {
  if (ref == null) {
    return
  }

  if (!isRef(ref)) {
    throw new TypeError("ref must be a writable signal or a callback.")
  }

  runAsOwner(null, () =>
    runWithMonitor(typeof ref === "function" ? untrackedMonitor : null, () => {
      if (typeof ref === "function") {
        ref(element)
      } else {
        ref.write(element)
      }
    }),
  )
}

export type { Ref }
export { validateRef, writeRef }
