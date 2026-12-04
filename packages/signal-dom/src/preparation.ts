import { Commit } from "./commit"
import { type ContextReads, type ProviderState, subscribeContexts } from "./context-environment"
import type { DomScope } from "./dom"
import type { Attempt, Instance } from "./instance"
import type { ComponentElement } from "./node"
import type { Rendered } from "./rendered"
import type { RenderPath, Scheduler } from "./scheduler"

type Plan = (dom: DomScope | null) => Rendered
type RetryProviders = Map<ProviderState, unknown>

interface RetryDependencies {
  readonly subscriptions: Set<VoidFunction>
  readonly settlements: Set<VoidFunction>
  readonly providers: RetryProviders
  readonly discarded: Set<Instance>
}

type Rollback = (retained?: RetryDependencies, discard?: boolean) => void

/**
 * Owns temporary hook subscriptions and new instances until a prepared tree
 * commits. A suspended or failed boundary retains only subscriptions needed for retry.
 */
class Preparation {
  public readonly commit: Commit
  public readonly values = new Map<ProviderState, unknown>()
  public canReuseComponents = true
  public canReuseMemo = true
  private readonly renderPaths: Array<RenderPath> = []
  private rollbacks: Array<Rollback> = []
  private readonly nodes = new Map<Instance, ComponentElement>()
  private readonly retainedContextReads = new Map<VoidFunction, ContextReads>()

  public constructor(
    scheduler: Scheduler,
    public readonly renderTarget?: Instance,
    renderPath?: RenderPath,
  ) {
    this.commit = new Commit(scheduler)
    this.includeRenderPath(renderPath)
  }

  public includeRenderPath(path: RenderPath | undefined): void {
    if (path !== undefined) {
      this.renderPaths.push(path)
    }
  }

  public renderWork(instance: Instance): "source" | "ancestor" | undefined {
    for (const path of this.renderPaths) {
      const work = path.get(instance)

      if (work !== undefined) {
        return work
      }
    }

    return undefined
  }

  public withoutComponentReuse<TResult>(execute: () => TResult, retained = false): TResult {
    const previous = this.canReuseComponents
    const previousMemo = this.canReuseMemo
    this.canReuseComponents = false
    this.canReuseMemo = previousMemo && !retained

    try {
      return execute()
    } finally {
      this.canReuseComponents = previous
      this.canReuseMemo = previousMemo
    }
  }

  /** Gives a boundary ownership of its content's preparation and commit-time retries. */
  public branch(): {
    run: <TResult>(execute: () => TResult) => TResult
    rollback: Rollback
  } {
    const callbacks: Array<Rollback> = []
    const rollback: Rollback = (retained, discard) => {
      for (const revert of callbacks.splice(0).reverse()) {
        revert(retained, discard)
      }
    }

    this.rollbacks.push(rollback)

    return {
      rollback,
      run: (execute) => {
        const previous = this.rollbacks
        this.rollbacks = callbacks

        try {
          return execute()
        } finally {
          this.rollbacks = previous
        }
      },
    }
  }

  public track(instance: Instance, attempt: Attempt, isNew: boolean): void {
    const previous = this.nodes.get(instance)

    this.nodes.set(instance, attempt.node)
    this.rollbacks.push((retained, discard) => {
      if (previous === undefined) {
        this.nodes.delete(instance)
      } else {
        this.nodes.set(instance, previous)
      }

      if (retained !== undefined && !attempt.committed) {
        this.retainAttempt(attempt, retained)
      } else {
        attempt.disconnect()
      }

      if (retained !== undefined && discard && !isNew) {
        retained.discarded.add(instance)
      }

      if (isNew) {
        instance.unmount()
      }
    })
  }

  private retainAttempt(attempt: Attempt, retained: RetryDependencies): void {
    const { cachedContexts, contextReads, disconnect } = attempt

    for (const [provider, value] of cachedContexts) {
      retained.providers.set(provider, value)
    }

    if (contextReads.size === 0) {
      retained.subscriptions.add(disconnect)
      return
    }

    for (const providers of contextReads.values()) {
      for (const [provider, value] of providers) {
        retained.providers.set(provider, value)
      }
    }

    const reads = this.retainedContextReads

    reads.set(disconnect, contextReads)
    retained.subscriptions.add(() => {
      reads.delete(disconnect)
      disconnect()
    })
  }

  public provide(provider: ProviderState, value: unknown): void {
    const hadPrevious = this.values.has(provider)
    const previous = this.values.get(provider)
    this.values.set(provider, value)
    this.rollbacks.push(() => {
      if (hadPrevious) {
        this.values.set(provider, previous)
      } else {
        this.values.delete(provider)
      }
    })
  }

  public nodeFor(instance: Instance): ComponentElement {
    return this.nodes.get(instance) ?? instance.node
  }

  public hasChangedProviders(providers: RetryProviders): boolean {
    for (const [provider, value] of providers) {
      if (this.values.has(provider) && !Object.is(this.values.get(provider), value)) {
        return true
      }
    }

    return false
  }

  public subscribeRetainedContexts(scheduler: Scheduler): void {
    const reads = this.retainedContextReads

    if (reads.size > 0) {
      // Publication of the values already read by this attempt is not a retry.
      scheduler.scheduleSubscription(() => {
        for (const contextReads of reads.values()) {
          subscribeContexts(contextReads)
        }

        reads.clear()
      })
    }
  }

  public retain(dependencies: RetryDependencies): void {
    this.rollbacks.push((retained, discard) => {
      for (const disconnect of dependencies.subscriptions) {
        if (retained === undefined) {
          disconnect()
        } else {
          retained.subscriptions.add(disconnect)
        }
      }

      for (const disconnect of dependencies.settlements) {
        // A promise from discarded content cannot wake the error fallback's suspension.
        if (retained === undefined || discard) {
          disconnect()
        } else {
          retained.settlements.add(disconnect)
        }
      }

      if (retained !== undefined) {
        for (const [provider, value] of dependencies.providers) {
          retained.providers.set(provider, value)
        }

        if (discard) {
          for (const instance of dependencies.discarded) {
            retained.discarded.add(instance)
          }
        }
      }

      dependencies.subscriptions.clear()
      dependencies.settlements.clear()
      dependencies.discarded.clear()
    })
  }

  public retainSubscription(disconnect: VoidFunction): void {
    this.rollbacks.push((retained) => {
      if (retained === undefined) {
        disconnect()
      } else {
        retained.subscriptions.add(disconnect)
      }
    })
  }

  public rollback(): void {
    for (const rollback of this.rollbacks.splice(0).reverse()) {
      rollback()
    }
  }
}

export type { Plan, RetryDependencies }
export { Preparation }
