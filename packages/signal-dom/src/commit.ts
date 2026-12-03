import { type DomScope, isContainer, nodes, remove } from "./dom"
import { type Rendered, unmount } from "./rendered"
import type { Scheduler } from "./scheduler"

/** Reversible DOM changes and deferred lifecycle work for a single render. */
class Commit {
  private readonly undo: Array<VoidFunction> = []
  private readonly deferred: Array<VoidFunction> = []
  private readonly removed: Array<Rendered> = []

  public constructor(private readonly scheduler: Scheduler) {}

  public checkpoint(): VoidFunction {
    const undo = this.undo.length
    const deferred = this.deferred.length
    const removed = this.removed.length
    const resetQueues = this.scheduler.checkpoint()

    return () => {
      resetQueues()
      this.deferred.length = deferred
      this.removed.length = removed

      for (const revert of this.undo.splice(undo).reverse()) {
        revert()
      }
    }
  }

  public record(revert: VoidFunction): void {
    this.undo.push(revert)
  }

  public after(apply: VoidFunction): void {
    this.deferred.push(apply)
  }

  public finish(): void {
    this.undo.length = 0

    for (const apply of this.deferred) {
      apply()
    }

    // Publish boundary state first so cleanup errors can schedule a separate recovery.
    for (const rendered of this.removed) {
      unmount(rendered)
    }
  }

  public insert(scope: DomScope, node: Node): void {
    const { parent, before } = scope

    if (node.parentNode !== parent || node.nextSibling !== before) {
      this.rememberPosition(node)
      parent.insertBefore(node, before)
    }
  }

  public place({ parent, before }: DomScope, children: ReadonlyArray<Rendered>): void {
    const ordered = children.flatMap((child) => [...nodes(child)])

    for (const node of ordered.reverse()) {
      this.insert({ parent, before }, node)
      before = node
    }
  }

  public remove(rendered: Rendered): void {
    if (rendered !== null) {
      for (const node of nodes(rendered)) {
        if (node.parentNode !== null) {
          this.rememberPosition(node)
          remove(node)
        }
      }

      this.removed.push(rendered)
    }
  }

  private rememberPosition(node: Node): void {
    const { parentNode, nextSibling } = node

    this.record(() => {
      if (isContainer(parentNode)) {
        parentNode.insertBefore(node, nextSibling)
      } else {
        remove(node)
      }
    })
  }
}

export { Commit }
