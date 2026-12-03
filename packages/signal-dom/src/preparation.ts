import { type ProviderState, subscribeContexts } from "./context-environment"
import type { DomScope } from "./dom"
import type { Attempt, Instance } from "./instance"
import type { ComponentElement } from "./node"
import type { Rendered } from "./rendered"

type Plan = (dom: DomScope | null) => Rendered

/**
 * Owns temporary hook subscriptions and new instances until a prepared tree
 * commits. A suspended or failed boundary retains only subscriptions needed for retry.
 */
class Preparation {
  public readonly values = new Map<ProviderState, unknown>()
  private readonly rollbacks: Array<(retained?: Set<VoidFunction>, discard?: boolean) => void> = []
  private readonly nodes = new Map<Instance, ComponentElement>()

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
        subscribeContexts(attempt.contextReads)
        retained.add(attempt.disconnect)
      } else {
        attempt.disconnect()
      }

      if (retained !== undefined && (isNew || discard)) {
        instance.transferSubscriptionsTo(retained)
      }

      if (isNew) {
        instance.unmount()
      }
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

  public retain(subscriptions: Set<VoidFunction>): void {
    this.rollbacks.push((retained) => {
      for (const disconnect of subscriptions) {
        if (retained === undefined) {
          disconnect()
        } else {
          retained.add(disconnect)
        }
      }

      subscriptions.clear()
    })
  }

  public rollback(checkpoint: number, retained?: Set<VoidFunction>, discard = false): void {
    for (const rollback of this.rollbacks.splice(checkpoint).reverse()) {
      rollback(retained, discard)
    }
  }
}

export type { Plan }
export { Preparation }
