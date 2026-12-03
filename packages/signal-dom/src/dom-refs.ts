import type { WritableSignal } from "@owanturist/signal"

import { type ProviderEnvironment, runWithProviders } from "./context-environment"
import { runWithMonitor, untrackedMonitor } from "./monitor"
import { runAsOwner } from "./owner"

/**
 * Receives the DOM element before effects run, and null when detached or replaced.
 * Callback signal reads through `use` are untracked.
 */
type RefCallback<TElement extends Element = Element> = (element: TElement | null) => void

/**
 * A callback ref or a writable signal that receives the DOM element.
 * A writable signal is shorthand for a callback that writes the received value.
 */
type Ref<TElement extends Element = Element> =
  | WritableSignal<TElement | null>
  | RefCallback<TElement>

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
    throw new TypeError('The "ref" prop must be a writable signal or a callback.')
  }
}

function writeRef(ref: unknown, element: Element | null, providers: ProviderEnvironment): void {
  if (ref == null) {
    return
  }

  if (!isRef(ref)) {
    throw new TypeError('The "ref" prop must be a writable signal or a callback.')
  }

  runWithProviders(providers, () =>
    runAsOwner(typeof ref === "function" ? "dom-ref-callback" : null, () =>
      runWithMonitor(typeof ref === "function" ? untrackedMonitor : null, () => {
        if (typeof ref === "function") {
          ref(element)
        } else {
          ref.write(element)
        }
      }),
    ),
  )
}

export type { Ref, RefCallback }
export { validateRef, writeRef }
