import type { Container } from "./dom"
import type { Child } from "./node"
import { reconcile } from "./reconcile"
import { unmount } from "./rendered"
import { ROOT_STATE, type Root } from "./root"
import { Scheduler } from "./scheduler"

const roots = new WeakMap<Container, Root>()

/**
 * Renders `node` and keeps it up to date until `unmount` is called.
 * A container's existing children are replaced. Omit it to render snapshots only.
 * Elements, shadow roots, and document fragments can each host an independent root.
 */
function mount(node: Child, container?: Container): Root {
  const scheduler = new Scheduler()
  const root: Root = {
    [ROOT_STATE]: { scheduler, rendered: null },
    unmount: () => {
      scheduler.dispose()

      if (container !== undefined && roots.get(container) === root) {
        roots.delete(container)
      }

      unmount(root[ROOT_STATE].rendered)
      root[ROOT_STATE].rendered = null
    },
  }

  if (container !== undefined) {
    roots.get(container)?.unmount()
    container.replaceChildren()
    roots.set(container, root)
  }

  try {
    root[ROOT_STATE].rendered = reconcile(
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

export { mount }
