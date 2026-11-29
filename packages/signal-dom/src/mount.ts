import type { Container } from "./dom"
import type { Child } from "./node"
import { reconcile } from "./reconcile"
import { type Rendered, type Snapshot, snapshot, unmount } from "./rendered"
import { Scheduler } from "./scheduler"

interface Root {
  /**
   * A plain copy of what is rendered right now.
   */
  readonly tree: () => null | Snapshot
  /**
   * Settles only this root's pending renders and effect re-runs synchronously.
   */
  readonly flush: VoidFunction
  readonly unmount: VoidFunction
}

const roots = new WeakMap<Container, Root>()

/**
 * Renders `node` and keeps it up to date until `unmount` is called.
 * A container's existing children are replaced. Omit it to render snapshots only.
 * Elements, shadow roots, and document fragments can each host an independent root.
 */
function mount(node: Child, container?: Container): Root {
  const scheduler = new Scheduler()
  let rendered: Rendered = null
  const root: Root = {
    tree: () => snapshot(rendered),
    flush: () => scheduler.flush(),
    unmount: () => {
      scheduler.dispose()

      if (container !== undefined && roots.get(container) === root) {
        roots.delete(container)
      }

      unmount(rendered)
      rendered = null
    },
  }

  if (container !== undefined) {
    roots.get(container)?.unmount()
    container.replaceChildren()
    roots.set(container, root)
  }

  try {
    rendered = reconcile(
      scheduler,
      null,
      null,
      node,
      container === undefined ? null : { parent: container, before: null },
    )
    scheduler.finishRender()
  } catch (error) {
    root.unmount()

    throw error
  }

  return root
}

export type { Root }
export { mount }
