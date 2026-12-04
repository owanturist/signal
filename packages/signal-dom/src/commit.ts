import { type DomScope, isContainer, nodes, remove } from "./dom"
import { optionSelect, rememberSelection, restoreSelectValue } from "./dom-select"
import { type Rendered, disposeAll, portalNodes } from "./rendered"
import type { Scheduler } from "./scheduler"

/** Reversible DOM changes and deferred lifecycle work for a single render. */
class Commit {
  private readonly undo: Array<VoidFunction> = []
  private readonly deferred: Array<VoidFunction> = []
  private readonly removed: Array<Rendered> = []
  private detached?: Map<Node, Node | null>
  private changedSelects?: Map<HTMLSelectElement, number>
  private selectionCheckpoint = 0

  public constructor(private readonly scheduler: Scheduler) {}

  public checkpoint(): VoidFunction {
    this.selectionCheckpoint += 1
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

  public changeOptions(select: HTMLSelectElement | null): void {
    if (select === null) {
      return
    }
    this.changedSelects ??= new Map()
    const changes = this.changedSelects
    const previous = changes.get(select)
    if (previous === this.selectionCheckpoint) {
      return
    }
    // Each rollback scope needs the selection from before its first option change.
    changes.set(select, this.selectionCheckpoint)
    this.record(() => {
      if (previous === undefined) {
        changes.delete(select)
      } else {
        changes.set(select, previous)
      }
    })
    rememberSelection(select, this)
  }

  public finish(): void {
    this.undo.length = 0

    for (const apply of this.deferred) {
      apply()
    }

    // Publish boundary state first so cleanup errors can schedule a separate recovery.
    const failure = disposeAll(this.removed)
    for (const select of this.changedSelects?.keys() ?? []) {
      restoreSelectValue(select)
    }
    // Report uncaught cleanup errors after the root has published its new tree.
    this.scheduler.reportCleanupFailure(failure)
  }

  public insert(scope: DomScope, node: Node): void {
    const { parent } = scope
    let { before } = scope
    // A root's following sibling can belong to a portal removed by this same update.
    while (before !== null && before.parentNode === null) {
      const nextSibling = this.detached?.get(before)
      if (nextSibling === undefined) {
        break
      }
      before = nextSibling
    }

    if (node.parentNode !== parent || node.nextSibling !== before) {
      this.rememberPosition(node, parent)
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
        this.detach(node)
      }
      for (const node of portalNodes(rendered)) {
        this.detach(node)
      }

      this.removed.push(rendered)
    }
  }

  private detach(node: Node): void {
    if (node.parentNode !== null) {
      this.detached ??= new Map()
      this.detached.set(node, node.nextSibling)
      this.rememberPosition(node)
      node.parentNode.removeChild(node)
    }
  }

  private rememberPosition(node: Node, destination?: Node): void {
    const { parentNode, nextSibling } = node
    this.changeOptions(optionSelect(parentNode, node))
    if (destination !== undefined && destination !== parentNode) {
      this.changeOptions(optionSelect(destination, node))
    }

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
