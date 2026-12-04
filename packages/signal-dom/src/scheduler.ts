interface Renderable {
  readonly depth: number
  readonly isMounted: boolean
  readonly render: (renderPath: RenderPath | undefined) => void
}

type RenderPath = ReadonlyMap<Renderable, "source" | "ancestor">

interface Runnable {
  readonly run: VoidFunction
}

interface Binding extends Runnable {
  readonly isControlled: boolean
}

// guards against renders or effects that keep triggering more renders
const MAX_RUNS_PER_FLUSH = 1000

/**
 * One mounted root's render and effect queues. Signal writes schedule a microtask;
 * the root can also flush its own pending work synchronously.
 */
class Scheduler {
  private readonly pendingRenders = new Set<Renderable>()
  private readonly renderPaths = new Map<Renderable, Map<Renderable, "source" | "ancestor">>()
  private readonly pendingBindings = new Set<Binding>()
  private readonly pendingEffects = new Set<Runnable>()
  private readonly pendingCommits: Array<VoidFunction> = []
  private readonly pendingContexts: Array<VoidFunction> = []
  private readonly pendingSubscriptions: Array<VoidFunction> = []
  private readonly pendingRefs: Array<VoidFunction> = []
  private cleanupFailure: { error: unknown } | undefined
  private errorListeners: Set<(error: unknown) => void> | undefined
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
    this.renderPaths.delete(instance)
  }

  public markRenderPath(
    target: Renderable,
    component: Renderable,
    role: "source" | "ancestor",
  ): void {
    if (this.isDisposed) {
      return
    }

    let path = this.renderPaths.get(target)

    if (path === undefined) {
      path = new Map()
      this.renderPaths.set(target, path)
    }

    if (path.get(component) !== "source") {
      path.set(component, role)
    }
  }

  public getRenderPath(target: Renderable): RenderPath | undefined {
    return this.renderPaths.get(target)
  }

  public hasPendingRender(instance: Renderable): boolean {
    return this.pendingRenders.has(instance)
  }

  public scheduleBinding(binding: Binding): void {
    if (!this.isDisposed) {
      this.pendingBindings.add(binding)
      this.requestFlush()
    }
  }

  public unscheduleBinding(binding: Binding): void {
    this.pendingBindings.delete(binding)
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

  public initializeEffect(effect: Runnable): void {
    if (this.isDisposed) {
      return
    }

    if (this.isFlushing) {
      this.scheduleEffect(effect)
    } else {
      effect.run()
    }
  }

  public scheduleCommit(commit: VoidFunction): void {
    if (!this.isDisposed) {
      this.pendingCommits.push(commit)
    }
  }

  public scheduleContext(publish: VoidFunction): void {
    if (!this.isDisposed) {
      this.pendingContexts.push(publish)
    }
  }

  public scheduleSubscription(subscribe: VoidFunction): void {
    if (!this.isDisposed) {
      this.pendingSubscriptions.push(subscribe)
    }
  }

  public scheduleRef(ref: VoidFunction): void {
    if (!this.isDisposed) {
      this.pendingRefs.push(ref)
    }
  }

  public reportCleanupFailure(failure: { error: unknown } | undefined): void {
    this.cleanupFailure ??= failure
  }

  public checkpoint(): VoidFunction {
    const commits = this.pendingCommits.length
    const refs = this.pendingRefs.length
    const contexts = this.pendingContexts.length
    const subscriptions = this.pendingSubscriptions.length

    return () => {
      this.pendingCommits.length = commits
      this.pendingRefs.length = refs
      this.pendingContexts.length = contexts
      this.pendingSubscriptions.length = subscriptions
    }
  }

  /**
   * Components commit in child-before-parent order, after the whole render has
   * updated the DOM. Initial effects remain synchronous without flushing writes.
   */
  public finishRender(): void {
    const failure = this.cleanupFailure
    this.cleanupFailure = undefined
    try {
      this.publishRender()
    } catch (error) {
      if (failure === undefined) {
        throw error
      }
    }
    if (failure !== undefined) {
      throw failure.error
    }
  }

  private publishRender(): void {
    for (const publish of this.pendingContexts.splice(0)) {
      if (this.isDisposed) {
        return
      }
      publish()
    }

    for (const subscribe of this.pendingSubscriptions.splice(0)) {
      if (this.isDisposed) {
        return
      }
      subscribe()
    }

    for (const ref of this.pendingRefs.splice(0)) {
      if (this.isDisposed) {
        return
      }

      ref()
    }

    const commits = this.pendingCommits.splice(0)

    for (const commit of commits) {
      if (this.isDisposed) {
        return
      }

      commit()
    }
  }

  /**
   * Settles renders, DOM bindings, then effect re-runs.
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
          this.renderPaths.clear()
          this.pendingBindings.clear()
          this.pendingEffects.clear()

          throw new Error(
            "The update limit was reached. Check for signal writes that repeatedly trigger renders, DOM updates, or effects.",
          )
        }
      }
    } finally {
      this.isFlushing = false
      this.pendingCommits.length = 0
      this.pendingRefs.length = 0
      this.pendingContexts.length = 0
      this.pendingSubscriptions.length = 0
    }
  }

  public onError(listener: (error: unknown) => void): VoidFunction {
    this.errorListeners ??= new Set()

    const listeners = this.errorListeners

    listeners.add(listener)

    return () => {
      listeners.delete(listener)
    }
  }

  public dispose(): void {
    this.isDisposed = true
    this.pendingRenders.clear()
    this.renderPaths.clear()
    this.pendingBindings.clear()
    this.pendingEffects.clear()
    this.pendingCommits.length = 0
    this.pendingRefs.length = 0
    this.pendingContexts.length = 0
    this.pendingSubscriptions.length = 0
  }

  private requestFlush(): void {
    if (!this.isScheduled) {
      this.isScheduled = true

      queueMicrotask(() => {
        this.isScheduled = false

        try {
          this.flush()
        } catch (error) {
          if (!this.errorListeners?.size) {
            throw error
          }

          for (const listener of this.errorListeners) {
            listener(error)
          }
        }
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

  private takeFirstBinding(): undefined | Binding {
    let first: undefined | Binding

    for (const binding of this.pendingBindings) {
      first ??= binding

      // Option attributes settle before controlled select values are applied.
      if (!binding.isControlled) {
        first = binding

        break
      }
    }

    if (first !== undefined) {
      this.pendingBindings.delete(first)
    }

    return first
  }

  private runNext(): boolean {
    const instance = this.takeShallowestRender()

    if (instance !== undefined) {
      const path = this.renderPaths.get(instance)
      this.renderPaths.delete(instance)

      if (instance.isMounted) {
        instance.render(path)
        this.finishRender()
      }

      return true
    }

    const binding = this.takeFirstBinding()

    if (binding !== undefined) {
      binding.run()

      return true
    }

    // Effects observe the DOM after renders and bindings have settled.
    const effect = this.takeFirstEffect()

    if (effect !== undefined) {
      effect.run()

      return true
    }

    return false
  }
}

export type { RenderPath }
export { Scheduler }
