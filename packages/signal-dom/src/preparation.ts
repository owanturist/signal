import { type ContextReads, type ProviderState, subscribeContexts } from "./context-environment"
import type { DomScope } from "./dom"
import type { Attempt, Instance } from "./instance"
import { untrackedMonitor } from "./monitor"
import type { ComponentElement } from "./node"
import type { Rendered } from "./rendered"
import type { Scheduler } from "./scheduler"

type Plan = (dom: DomScope | null) => Rendered
type RetryProviders = Map<ProviderState, unknown>

interface RetryDependencies {
  readonly subscriptions: Set<VoidFunction>
  readonly settlements: Set<VoidFunction>
  readonly providers: RetryProviders
}

/**
 * Owns temporary hook subscriptions and new instances until a prepared tree
 * commits. A suspended or failed boundary retains only subscriptions needed for retry.
 */
class Preparation {
  public readonly values = new Map<ProviderState, unknown>()
  private readonly rollbacks: Array<(retained?: RetryDependencies, discard?: boolean) => void> = []
  private readonly nodes = new Map<Instance, ComponentElement>()
  private readonly retainedContextReads = new Map<VoidFunction, ContextReads>()

  public get checkpoint(): number {
    return this.rollbacks.length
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

      if (retained !== undefined && (isNew || discard)) {
        instance.transferSubscriptionsTo(retained, discard === true)
      }

      if (isNew) {
        instance.unmount()
      }
    })
  }

  private retainAttempt(attempt: Attempt, retained: RetryDependencies): void {
    const { contextReads, disconnect } = attempt

    if (contextReads.size === 0) {
      retained.subscriptions.add(disconnect)
      return
    }

    for (const provider of contextReads.keys()) {
      const value = this.values.has(provider)
        ? this.values.get(provider)
        : provider.signal.read(untrackedMonitor).value

      retained.providers.set(provider, value)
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
      }

      dependencies.subscriptions.clear()
      dependencies.settlements.clear()
    })
  }

  public rollback(checkpoint: number, retained?: RetryDependencies, discard = false): void {
    for (const rollback of this.rollbacks.splice(checkpoint).reverse()) {
      rollback(retained, discard)
    }
  }
}

export type { Plan, RetryDependencies }
export { Preparation }
