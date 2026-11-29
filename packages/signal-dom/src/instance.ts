import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import { type DomScope, componentScope, insert, remove } from "./dom"
import type { EffectSlot } from "./effect-slot"
import type { ComponentVNode } from "./node"
import { runAsOwner } from "./owner"
import { runWithMonitor } from "./read"
import { reconcile } from "./reconcile"
import { type Rendered, unmount } from "./rendered"
import type { Scheduler } from "./scheduler"

type Slot =
  | EffectSlot
  | {
      readonly kind: "ref"
      readonly value: unknown
    }

/**
 * A mounted component. It re-renders when a signal it read changes,
 * and it keeps the refs and effects of its `use*` calls by their identities.
 */
class Instance {
  public readonly depth: number
  public readonly anchor: Comment | null
  public output: Rendered = null
  public isMounted = true

  private readonly factory = new MonitorFactory()
  private readonly disconnect: VoidFunction
  private readonly slots = new Map<string, Slot>()
  // identities used by the current render
  private readonly marked = new Set<string>()

  public constructor(
    public node: ComponentVNode,
    parent: null | Instance,
    public readonly scheduler: Scheduler,
    private readonly dom: DomScope | null,
  ) {
    this.depth = parent === null ? 0 : parent.depth + 1
    this.anchor = dom?.parent.ownerDocument.createComment("") ?? null

    if (dom !== null && this.anchor !== null) {
      insert(dom, this.anchor)
    }
    this.disconnect = this.factory.connect(() => {
      this.scheduler.scheduleRender(this)
    })
  }

  public render(): void {
    this.scheduler.unscheduleRender(this)
    this.marked.clear()

    const next = runWithMonitor(
      // a fresh monitor drops the previous render's dependencies
      this.factory.create(),
      () => runAsOwner({ instance: this, scope: [] }, this.node.render),
    )

    this.output = reconcile(
      this.scheduler,
      this,
      this.output,
      next,
      this.dom === null || this.anchor === null ? null : componentScope(this.anchor, this.dom),
    )
    this.scheduler.scheduleCommit(() => {
      if (this.isMounted) {
        this.commit()
      }
    })
  }

  public update(node: ComponentVNode): void {
    this.node = node
    this.render()
  }

  /**
   * Marks `identity` as used by the current render and returns its slot, if any.
   */
  public claim(identity: string): undefined | Slot {
    if (this.marked.has(identity)) {
      throw new Error(
        `The identity ${identity} is used twice in one render. Give each call its own id, or wrap repeated calls in keyed().`,
      )
    }

    this.marked.add(identity)

    return this.slots.get(identity)
  }

  public store(identity: string, slot: Slot): void {
    this.slots.set(identity, slot)
  }

  public unmount(): void {
    if (!this.isMounted) {
      return
    }

    this.isMounted = false
    this.scheduler.unscheduleRender(this)
    this.disconnect()
    unmount(this.output)

    for (const slot of this.slots.values()) {
      if (slot.kind === "effect") {
        slot.dispose()
      }
    }

    this.slots.clear()
    remove(this.anchor)
  }

  /**
   * Drops what the render didn't use, then commits the remaining effects.
   */
  private commit(): void {
    for (const [identity, slot] of this.slots) {
      if (!this.marked.has(identity)) {
        if (slot.kind === "effect") {
          slot.dispose()
        }

        this.slots.delete(identity)
      }
    }

    for (const slot of this.slots.values()) {
      if (slot.kind === "effect") {
        slot.commit()
      }
    }
  }
}

export type { Slot }
export { Instance }
