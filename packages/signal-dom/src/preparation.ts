import type { DomScope } from "./dom"
import type { Attempt, Instance } from "./instance"
import type { Rendered } from "./rendered"

type Plan = (dom: DomScope | null) => Rendered

/**
 * Owns temporary hook subscriptions and new instances until a prepared tree
 * commits. A suspended or failed boundary retains only subscriptions needed for retry.
 */
class Preparation {
  private readonly rollbacks: Array<(retained?: Set<VoidFunction>) => void> = []

  public get checkpoint(): number {
    return this.rollbacks.length
  }

  public track(instance: Instance, attempt: Attempt, isNew: boolean): void {
    this.rollbacks.push((retained) => {
      if (retained !== undefined && !attempt.committed) {
        retained.add(attempt.disconnect)
      } else {
        attempt.disconnect()
      }

      if (isNew) {
        instance.unmount()
      }
    })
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

  public rollback(checkpoint: number, retained?: Set<VoidFunction>): void {
    for (const rollback of this.rollbacks.splice(checkpoint).reverse()) {
      rollback(retained)
    }
  }
}

export type { Plan }
export { Preparation }
