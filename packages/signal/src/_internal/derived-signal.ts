import type { Equal } from "../equal"

import { BaseSignal } from "./base-signal"
import { enqueue } from "./enqueue"
import { type Monitor, UNTRACKED_MONITOR, injectMonitor } from "./monitor"
import { MonitorEmitter } from "./monitor-emitter"
import { Signal } from "./signal"

class DerivedSignal<T> extends BaseSignal<T> {
  // the inner monitor proxies the setters to the outer monitor
  private readonly _monitor = new MonitorEmitter(() => {
    let subscribed = false

    /**
     * The getter's exceptions are swallowed: the readers re-run the getter on their next read
     * and observe the exception there, or a fresh value. The readers never call equals,
     * so its exception is rethrown to surface from the write.
     */
    let rethrow = false

    try {
      /**
       * A stale value is not comparable: the getter threw on the last read,
       * so the readers observed an exception rather than the value.
       */
      if (!this._stale) {
        const value = this._getValue(UNTRACKED_MONITOR)

        rethrow = true
        const equal = this._equals(this._value, value)
        rethrow = false

        if (equal) {
          // subscribe back to the dependencies
          injectMonitor(this._getValue, this._monitor)
          subscribed = true
        }
      }
    } catch (error) {
      if (rethrow) {
        throw error
      }
    } finally {
      /**
       * The emitter is already detached from the dependencies, so unless it subscribed back,
       * it treats the derived as changed, even when something threw.
       */
      if (!subscribed) {
        this._stale = true
        enqueue((push) => push(this._emitters))
      }
    }
  }, true)._create()

  // biome-ignore lint/style/noNonNullAssertion: the value is never null because it assigns the value from the _getValue on the first _getter call
  private _value: T = null!
  private _stale = true

  public constructor(
    private readonly _getValue: (monitor: Monitor) => T,
    private readonly _setValue: (value: T, monitor: Monitor) => void,
    equals: Equal<T>,
  ) {
    super(equals)
  }

  protected _getter(): T {
    const value = this._getValue(this._monitor)

    if (this._stale) {
      this._value = value
      this._stale = false
    }

    return this._value
  }

  protected _setter(value: T): boolean {
    this._setValue(value, UNTRACKED_MONITOR)

    return false
  }

  protected _clone(value: T, equals: Equal<T>): Signal<T> {
    return new Signal(value, equals)
  }
}

export { DerivedSignal }
