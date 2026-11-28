interface Renderable {
  readonly depth: number
  readonly isMounted: boolean
  readonly render: VoidFunction
}

interface Runnable {
  readonly run: VoidFunction
}

// guards against renders or effects that keep triggering more renders
const MAX_RUNS_PER_FLUSH = 1000

/**
 * One mounted root's render and effect queues. Signal writes schedule a microtask;
 * the root can also flush its own pending work synchronously.
 */
class Scheduler {
  private readonly pendingRenders = new Set<Renderable>()
  private readonly pendingEffects = new Set<Runnable>()
  private isScheduled = false
  private isFlushing = false
  private isDisposed = false

  public scheduleRender(instance: Renderable): void {
    if (this.isDisposed) {
      return
    }

    this.pendingRenders.add(instance)
    this.requestFlush()
  }

  public unscheduleRender(instance: Renderable): void {
    this.pendingRenders.delete(instance)
  }

  public scheduleEffect(effect: Runnable): void {
    if (this.isDisposed) {
      return
    }

    this.pendingEffects.add(effect)
    this.requestFlush()
  }

  public unscheduleEffect(effect: Runnable): void {
    this.pendingEffects.delete(effect)
  }

  /**
   * Settles this root's renders, parents before children, then effect re-runs.
   */
  public flush(): void {
    if (this.isDisposed || this.isFlushing) {
      // the running flush picks up whatever was scheduled meanwhile
      return
    }

    this.isFlushing = true

    try {
      for (let runs = 1; this.runNext(); runs += 1) {
        if (runs >= MAX_RUNS_PER_FLUSH) {
          this.pendingRenders.clear()
          this.pendingEffects.clear()

          throw new Error(
            "Too many renders: a render or an effect keeps writing to a signal it reads",
          )
        }
      }
    } finally {
      this.isFlushing = false
    }
  }

  public dispose(): void {
    this.isDisposed = true
    this.pendingRenders.clear()
    this.pendingEffects.clear()
  }

  private requestFlush(): void {
    if (!this.isScheduled) {
      this.isScheduled = true

      queueMicrotask(() => {
        this.isScheduled = false
        this.flush()
      })
    }
  }

  private takeShallowestRender(): undefined | Renderable {
    let shallowest: undefined | Renderable

    for (const instance of this.pendingRenders) {
      if (shallowest === undefined || instance.depth < shallowest.depth) {
        shallowest = instance
      }
    }

    if (shallowest !== undefined) {
      this.pendingRenders.delete(shallowest)
    }

    return shallowest
  }

  private takeFirstEffect(): undefined | Runnable {
    for (const effect of this.pendingEffects) {
      this.pendingEffects.delete(effect)

      return effect
    }

    return undefined
  }

  private runNext(): boolean {
    const instance = this.takeShallowestRender()

    if (instance !== undefined) {
      if (instance.isMounted) {
        instance.render()
      }

      return true
    }

    // effects wait for this root's renders, so a dropped effect is disposed before it re-runs
    const effect = this.takeFirstEffect()

    if (effect !== undefined) {
      effect.run()

      return true
    }

    return false
  }
}

export { Scheduler }
