import type { Destructor } from "@owanturist/signal"
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import { type ProviderEnvironment, runWithProviders } from "./context-environment"
import { runWithMonitor, untrackedMonitor } from "./monitor"
import { runAsOwner } from "./owner"
import type { Scheduler } from "./scheduler"

/**
 * The state of a `useEffect` call. It first runs at the commit of the render that creates it.
 * Later runs go through the scheduler after pending renders,
 * so a render that stops calling it disposes it before it could run with a stale branch.
 */
class EffectSlot {
  public readonly kind = "effect"

  private readonly factory = new MonitorFactory()
  private disconnect: null | VoidFunction = null
  private isInvalidated = false
  private previousDependencies: ReadonlyArray<unknown> | undefined
  private cleanup: Destructor = undefined

  public constructor(
    // the latest render's closure, so a re-run never sees stale values
    public listener: () => Destructor,
    public dependencies: ReadonlyArray<unknown> | undefined,
    private readonly scheduler: Scheduler,
    private readonly onError: (error: unknown) => boolean,
    private readonly providers: () => ProviderEnvironment,
  ) {}

  public commit(): void {
    if (this.disconnect === null) {
      this.disconnect = this.factory.connect(() => {
        this.isInvalidated = true
        this.scheduler.scheduleEffect(this)
      })
      this.scheduler.initializeEffect(this)
    } else if (
      this.isInvalidated ||
      this.dependencies === undefined ||
      this.previousDependencies === undefined ||
      this.dependencies.length !== this.previousDependencies.length ||
      this.dependencies.some(
        (value, index) => !Object.is(value, this.previousDependencies?.[index]),
      )
    ) {
      this.scheduler.scheduleEffect(this)
    } else {
      // restored dependencies cancel only dependency-driven re-runs, not signal invalidations
      this.scheduler.unscheduleEffect(this)
    }
  }

  public run(): void {
    this.scheduler.unscheduleEffect(this)
    this.isInvalidated = false
    this.previousDependencies = this.dependencies?.slice()
    const { disconnect } = this
    if (disconnect === null || !this.runCleanup() || this.disconnect !== disconnect) {
      return
    }
    // a fresh monitor drops the previous run's signal dependencies
    try {
      this.cleanup = runWithProviders(this.providers(), () =>
        runAsOwner("effect-listener", () => runWithMonitor(this.factory.create(), this.listener)),
      )
      if (this.cleanup !== undefined && typeof this.cleanup !== "function") {
        const result: unknown = this.cleanup
        this.cleanup = undefined
        // An unsupported async listener must not leave an unhandled rejection behind.
        Promise.resolve(result).catch(() => undefined)
        throw new TypeError('The "useEffect" callback must return a cleanup function or undefined.')
      }
    } catch (error) {
      if (!this.onError(error)) {
        throw error
      }
    } finally {
      if (this.disconnect !== disconnect) {
        // Disposal can happen inside the listener, before it returns its cleanup.
        disconnect()
        this.runCleanup()
      }
    }
  }

  public dispose(): void {
    this.scheduler.unscheduleEffect(this)
    this.disconnect?.()
    this.disconnect = null
    this.isInvalidated = false
    this.runCleanup()
  }

  private runCleanup(): boolean {
    const { cleanup } = this

    this.cleanup = undefined

    if (typeof cleanup === "function") {
      try {
        runWithProviders(this.providers(), () =>
          runAsOwner("effect-cleanup", () => runWithMonitor(untrackedMonitor, cleanup)),
        )
      } catch (error) {
        if (!this.onError(error)) {
          throw error
        }

        return false
      }
    }

    return true
  }
}

export { EffectSlot }
