import type { Destructor } from "@owanturist/signal"
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import { runAsOwner } from "./owner"
import { runWithMonitor } from "./read"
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
    this.runCleanup()
    // a fresh monitor drops the previous run's signal dependencies
    this.cleanup = runAsOwner(null, () => runWithMonitor(this.factory.create(), this.listener))
  }

  public dispose(): void {
    this.scheduler.unscheduleEffect(this)
    this.disconnect?.()
    this.disconnect = null
    this.isInvalidated = false
    this.runCleanup()
  }

  private runCleanup(): void {
    const { cleanup } = this

    this.cleanup = undefined

    if (typeof cleanup === "function") {
      runAsOwner(null, () => runWithMonitor(null, cleanup))
    }
  }
}

export { EffectSlot }
