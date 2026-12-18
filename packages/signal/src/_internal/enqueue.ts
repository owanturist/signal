import type { DerivedSignal } from "./derived-signal"
import type { MonitorEmitter } from "./monitor-emitter"

/**
 * Orchestrates invalidation and emission of {@link MonitorEmitter}s to prevent
 * re-subscription loops while ensuring {@link DerivedSignal}s observe the latest
 * state before downstream updates. Derived emitters are emitted immediately to
 * leverage their comparison logic, whereas direct emitters are batched and
 * flushed later via {@link MonitorEmitQueue._process}, avoiding redundant
 * scheduling while maintaining consistent propagation order.
 *
 * @remarks
 * An emitter is detached from its sources as soon as it is pushed, so skipping its emission
 * would unsubscribe it forever. That is why an exception never interrupts the queue:
 * it is recorded via {@link MonitorEmitQueue._fail}, every emitter still emits,
 * and only then {@link MonitorEmitQueue._process} rethrows the first recorded exception.
 */
class MonitorEmitQueue {
  private readonly _emitters = new Set<MonitorEmitter>()

  /**
   * The first recorded exception, rethrown by {@link MonitorEmitQueue._process}.
   * It is boxed, because anything can be thrown, including `undefined`.
   */
  private _failed?: { readonly _error: unknown }

  /**
   * Records the exception unless an earlier one is already recorded.
   * Only the first exception is rethrown, the later ones are dropped.
   *
   * @param error - The thrown exception.
   */
  public _fail(error: unknown): void {
    this._failed ??= { _error: error }
  }

  /**
   * Adds the provided emitters to the queue for later processing.
   *
   * @remarks Invalidates each emitter immediately so that {@link DerivedSignal}s observe the latest version,
   * then triggers derived emitters synchronously to leverage their comparison logic, while
   * queueing non-derived emitters for deferred emission.
   *
   * @param emitters - The captured set of weak references to {@link MonitorEmitter}s awaiting processing.
   */
  public readonly _push = (emitters: ReadonlySet<WeakRef<MonitorEmitter>>): void => {
    /**
     * Calling the {@link MonitorEmitter._emit} might cause the same {@link Signal} (host of the {@link emitters})
     * to be scheduled again for the same monitor ({@link DerivedSignal} when source sets the comparably equal value).
     * It causes infinite loop, where the {@link MonitorEmitter._invalidate} first unsubscribes from the source {@link Signal} but
     * the {@link DerivedSignal}'s {@link MonitorEmitter._emit} subscribes it back.
     *
     * To prevent this, the _push should only iterate over the emitters present at the moment of the call.
     */
    for (const ref of Array.from(emitters)) {
      const emitter = ref.deref()

      if (emitter) {
        /**
         * Invalidate the emitter as soon as it is scheduled
         * so the {@link DerivedSignal}s can read a fresh value due to version increment.
         */
        emitter._invalidate()

        if (emitter._derived) {
          /**
           * Emit immediately so {@link DerivedSignal}s utilize the equals function to either:
           * 1. NOT CHANGED: resubscribe to sources
           * 2. CHANGED: marks as stale and _push's its._emitters so they end up here either emitting ({@link DerivedSignal}) or scheduling ({@link Signal}).
           */
          try {
            emitter._emit()
          } catch (error) {
            /**
             * Keep pushing: the rest of the emitters must not miss the change.
             * A derived emitter rethrows its equals exception after scheduling its readers.
             */
            this._fail(error)
          }
        } else {
          // Schedule the emit when all the emitters are collected.
          this._emitters.add(emitter)
        }
      }
    }
  }

  /**
   * Iterates through all registered emitters and triggers their emission cycle.
   *
   * @throws the first exception recorded via {@link MonitorEmitQueue._fail}, after every emitter has emitted.
   */
  public _process(): void {
    for (const emitter of this._emitters) {
      try {
        emitter._emit()
      } catch (error) {
        // keep emitting: the rest of the emitters are already detached and must not miss the change
        this._fail(error)
      }
    }

    if (this._failed) {
      throw this._failed._error
    }
  }
}

let Queue: null | MonitorEmitQueue = null

/**
 * Runs a queue-backed execution block, ensuring that nested enqueue calls share
 * the same monitor emit queue and that queued emitters are processed exactly once.
 *
 * @remarks
 * Exceptions do not interrupt the propagation. When the execution block or any emitter throws,
 * the queue still resets, every queued emitter still emits, and then the first exception
 * in the order they were thrown is rethrown, while the later ones are dropped.
 * Usually it is the execution block's own exception, since the queued emitters emit after it,
 * unless a derived emitter recorded one earlier during the same execution (e.g. from equals).
 * Nested calls share the outermost queue, so they rethrow the execution block's exception immediately,
 * while exceptions thrown by the emitters surface from the outermost call.
 *
 * The recovery from a stack overflow (e.g. an effect writing the signal it reads) is partial:
 * the queue resets, but the emitters detached by the overflowed frames might never emit,
 * so such effects stay unsubscribed for good and such derived signals stay stale until read.
 *
 * @template TResult - The value returned by the execution block.
 * @param execute - Callback invoked with the active monitor emit queue.
 *
 * @returns The value produced by the provided execution block.
 */
function enqueue<TResult>(
  execute: (push: (emitters: ReadonlySet<WeakRef<MonitorEmitter>>) => void) => TResult,
): TResult {
  // Continue the execution if the queue is already initialized.
  if (Queue) {
    return execute(Queue._push)
  }

  // Initialize the queue and start the execution sequence.
  const queue = new MonitorEmitQueue()

  Queue = queue

  try {
    /**
     * The execution might lead to other {@link enqueue} calls,
     * so they all will collect the emitters in the same queue
     * ensuring that an emitter is emitted only once.
     */
    return execute(queue._push)
  } catch (error) {
    // Record the exception first, so it takes precedence over the ones thrown while processing.
    queue._fail(error)

    throw error
  } finally {
    /**
     * Drop the global queue before processing to allow nested scheduling,
     * when {@link MonitorEmitter._emit} enqueues new emitters for the next tick.
     */
    Queue = null

    /**
     * Process even when the execution throws: the queued emitters are already detached from their sources.
     * It rethrows the first recorded exception, so it replaces the execution's exception with the same one.
     */
    queue._process()
  }
}

export { enqueue }
