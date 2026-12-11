import type { Monitor, ReadableSignal } from "@owanturist/signal"

import { type Context, getContext } from "./context"
import { readContext } from "./context-environment"
import { getOwner, getUseMonitor, runReader } from "./owner"
import { readSignal } from "./readable-signal"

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

function publish(promise: object, name: string, value: unknown): boolean {
  try {
    return Reflect.set(promise, name, value)
  } catch {
    // Promise metadata is an optional optimization; internal records remain authoritative.
    return false
  }
}

function isPending(promise: InstrumentedPromise): boolean {
  try {
    return promise.status === "pending"
  } catch {
    return false
  }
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
  const previous = records.get(promise)

  // Metadata setters may accept an assignment without storing its actual value.
  // Once observed, a terminal result belongs to this promise identity.
  if (previous !== undefined && previous.state.status !== "pending") {
    return previous
  }

  if (settled !== undefined) {
    const record = { state: settled }
    records.set(promise, record)
    return record
  }

  if (previous !== undefined) {
    return previous
  }

  const listeners = new Set<VoidFunction>()
  const record: PromiseRecord = { state: { status: "pending", listeners } }

  records.set(promise, record)

  const instrumented: InstrumentedPromise = promise
  const ownsStatus =
    typeof instrumented.status !== "string" && publish(instrumented, "status", "pending")

  Promise.resolve(promise).then(
    (value) => {
      record.state = { status: "fulfilled", value }

      if (ownsStatus && isPending(instrumented) && publish(instrumented, "value", value)) {
        publish(instrumented, "status", "fulfilled")
      }

      for (const listener of listeners) {
        listener()
      }

      listeners.clear()
    },
    (error: unknown) => {
      record.state = { status: "rejected", error }

      if (ownsStatus && isPending(instrumented) && publish(instrumented, "reason", error)) {
        publish(instrumented, "status", "rejected")
      }

      for (const listener of listeners) {
        listener()
      }

      listeners.clear()
    },
  )

  return record
}

interface ContextReference<TValue> {
  // biome-ignore lint/style/useNamingConvention: Provider is a public JSX component property
  readonly Provider: Context<TValue>
}

function isPromiseLike<TValue>(source: object): source is PromiseLike<TValue> {
  return "then" in source && typeof source.then === "function"
}

/**
 * Reads a context, signal, custom reader, or promise without requiring the hooks compiler.
 *
 * Contexts resolve the executing component's nearest provider and return its value
 * unchanged. An object or component with .Provider aliases that context.
 * Required contexts throw without a matching provider. Optional contexts use
 * their fallback. Provider value reads follow the same monitor rules as signals.
 *
 * Signals and reader callbacks track a component render, memo factory, or effect listener,
 * and read untracked during a ref initializer, DOM ref callback,
 * effect cleanup, JSX event handler, or `useEvent` callback. In a `useEvent`
 * callback, contexts resolve from the registering component’s providers.
 * The runtime supplies the appropriate monitor to `use`; a reader callback also
 * receives it for custom types or multiple reads. Nested readers share that monitor.
 * Hook registration is forbidden in readers and in synchronous helpers they call.
 * Functions created by an initializer or factory use the monitor active when called.
 * Signal read methods receive an explicit monitor without an ambient `use` monitor
 * or hook owner. Custom data abstractions must read through the supplied monitor.
 * Timers, promise continuations, and manually registered event handlers do not
 * receive a monitor from signal-dom. Monitor injection lasts only for synchronous execution.
 * Use `untracked` for signal reads when no runtime-provided monitor is available.
 *
 * Read promises during render, including inside `useMemo` factories and `useRef` initializers.
 * Pending promises suspend the nearest SuspenseBoundary; rejected promises
 * throw their reason to the nearest ErrorBoundary.
 *
 * The caller owns promise creation, caching, and invalidation. Reuse the same
 * promise across retries. Calls can appear in branches and loops, without an id
 * or compiler transform. A suspended component retries from the beginning.
 * Promises with status "fulfilled" expose their value immediately; status
 * "rejected" throws their reason. Ordinary mutable promises receive these fields
 * as they settle; an existing string status remains owned by its provider.
 * Metadata writes are best effort. The first observed terminal result is retained;
 * changing its metadata does not restart a promise. Use a new identity for new work.
 * Do not swallow suspension with try/catch; handle rejection on the promise or
 * with an ErrorBoundary.
 */
// biome-ignore lint/style/useUnifiedTypeSignatures: context and provider-reference inference must precede ordinary callable reader inference
function use<TValue>(source: Context<TValue> | ContextReference<TValue>): TValue
function use<TValue>(
  source: ReadableSignal<TValue> | ((monitor: Monitor) => TValue) | PromiseLike<TValue>,
): TValue
function use<TValue>(
  source:
    | Context<TValue>
    | ContextReference<TValue>
    | ReadableSignal<TValue>
    | ((monitor: Monitor) => TValue)
    | PromiseLike<TValue>,
): TValue {
  const monitor = getUseMonitor()
  const context = getContext(source)

  if (context !== undefined) {
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: context overloads associate the provider with its exact value type
    return readContext(context, monitor, source) as TValue
  }

  if (!isPromiseLike(source)) {
    if (typeof source === "function") {
      // biome-ignore lint/nursery/noUnsafeTypeAssertion: contexts and provider references were handled before ordinary reader dispatch
      const reader = source as (monitor: Monitor) => TValue
      return runReader(reader, monitor)
    }

    // biome-ignore lint/nursery/noUnsafeTypeAssertion: provider references were resolved above, leaving only readable signals after callable and promise dispatch
    return readSignal(source as ReadableSignal<TValue>, monitor)
  }

  getOwner("use(promise)")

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
