import type { Destructor } from "@owanturist/signal"
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import { runWithMonitor } from "./monitor"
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
    if (!this.runCleanup()) {
      return
    }
    // a fresh monitor drops the previous run's signal dependencies
    try {
      this.cleanup = runAsOwner(null, () => runWithMonitor(this.factory.create(), this.listener))
    } catch (error) {
      if (!this.onError(error)) {
        throw error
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
        runAsOwner(null, () => runWithMonitor(null, cleanup))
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
