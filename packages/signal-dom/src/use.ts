import type { Monitor, ReadableSignal } from "@owanturist/signal"

import { getMonitor } from "./monitor"
import { getOwner } from "./owner"

interface PendingPromise {
  status: "pending"
  readonly listeners: Set<VoidFunction>
}

interface FulfilledPromise {
  readonly status: "fulfilled"
  readonly value: unknown
}

interface RejectedPromise {
  readonly status: "rejected"
  readonly error: unknown
}

interface PromiseRecord {
  state: PendingPromise | FulfilledPromise | RejectedPromise
}

interface InstrumentedPromise extends PromiseLike<unknown> {
  status?: unknown
  value?: unknown
  reason?: unknown
}

const records = new WeakMap<object, PromiseRecord>()

class Suspension {
  public constructor(public readonly promises: ReadonlySet<PromiseRecord>) {}
}

function settledState(
  promise: PromiseLike<unknown>,
): FulfilledPromise | RejectedPromise | undefined {
  if ("status" in promise) {
    if (promise.status === "fulfilled") {
      return { status: "fulfilled", value: "value" in promise ? promise.value : undefined }
    }

    if (promise.status === "rejected") {
      return { status: "rejected", error: "reason" in promise ? promise.reason : undefined }
    }
  }

  return undefined
}

function recordPromise(promise: PromiseLike<unknown>): PromiseRecord {
  const settled = settledState(promise)

  if (settled !== undefined) {
    return { state: settled }
  }

  const previous = records.get(promise)

  if (previous !== undefined) {
    return previous
  }

  const listeners = new Set<VoidFunction>()
  const record: PromiseRecord = { state: { status: "pending", listeners } }

  records.set(promise, record)

  const instrumented: InstrumentedPromise = promise
  const ownsStatus =
    typeof instrumented.status !== "string" && Reflect.set(instrumented, "status", "pending")

  Promise.resolve(promise).then(
    (value) => {
      record.state = { status: "fulfilled", value }

      if (
        ownsStatus &&
        instrumented.status === "pending" &&
        Reflect.set(instrumented, "value", value)
      ) {
        Reflect.set(instrumented, "status", "fulfilled")
      }

      for (const listener of listeners) {
        listener()
      }

      listeners.clear()
    },
    (error: unknown) => {
      record.state = { status: "rejected", error }

      if (
        ownsStatus &&
        instrumented.status === "pending" &&
        Reflect.set(instrumented, "reason", error)
      ) {
        Reflect.set(instrumented, "status", "rejected")
      }

      for (const listener of listeners) {
        listener()
      }

      listeners.clear()
    },
  )

  return record
}

function isPromiseLike<TValue>(
  source: ReadableSignal<TValue> | ((monitor: Monitor) => TValue) | PromiseLike<TValue>,
): source is PromiseLike<TValue> {
  return "then" in source && typeof source.then === "function"
}

/**
 * Reads a signal, custom reader, or promise without requiring the hooks compiler.
 *
 * Signals use the active render or effect monitor, or read untracked elsewhere.
 * A reader callback receives that same monitor for custom types or multiple reads.
 * Tracking lasts only for synchronous execution; signal reads in ref initializers,
 * DOM ref callbacks, cleanup, event handlers, timers, and code after await are untracked.
 *
 * Promises can only be read during render. Pending promises suspend the nearest
 * SuspenseBoundary; rejected promises throw their reason to the nearest ErrorBoundary.
 *
 * The caller owns promise creation, caching, and invalidation. Reuse the same
 * promise across retries. Calls can appear in branches and loops, without an id
 * or compiler transform. A suspended component retries from the beginning.
 * Promises with status "fulfilled" expose their value immediately; status
 * "rejected" throws their reason. Ordinary mutable promises receive these fields
 * as they settle; an existing string status remains owned by its provider.
 * Do not swallow suspension with try/catch; handle rejection on the promise or
 * with an ErrorBoundary.
 */
function use<TValue>(
  source: ReadableSignal<TValue> | ((monitor: Monitor) => TValue) | PromiseLike<TValue>,
): TValue {
  if (!isPromiseLike(source)) {
    return typeof source === "function" ? source(getMonitor()) : source.read(getMonitor())
  }

  getOwner("use")

  const record = recordPromise(source)
  const { state } = record

  if (state.status === "pending") {
    throw new Suspension(new Set([record]))
  }

  if (state.status === "rejected") {
    throw state.error
  }

  // biome-ignore lint/nursery/noUnsafeTypeAssertion: records are keyed by the original promise, whose resolved type is TValue
  return state.value as TValue
}

export type { PromiseRecord }
export { Suspension, use }
