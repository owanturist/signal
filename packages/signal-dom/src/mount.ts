import type { Container } from "./dom"
import { assertOutsideRender } from "./execution"
import type { Node } from "./node"
import { reconcile } from "./reconcile"
import { unmount } from "./rendered"
import { ROOT_STATE, type Root } from "./root"
import { Scheduler } from "./scheduler"

const roots = new WeakMap<Container, Root>()

/**
 * Renders `node` and keeps it up to date until `unmount` is called.
 * Replaces all existing children. Omit the container for snapshots.
 * Elements, shadow roots, and document fragments can each contain an independent root.
 * Root lifecycle operations cannot run during component or binding evaluation.
 */
function mount(node: Node, container?: Container): Root {
  assertOutsideRender("mount")

  const scheduler = new Scheduler()
  if (container !== undefined) {
    roots.get(container)?.unmount()
    container.replaceChildren()
  }
  const scope = container === undefined ? null : { parent: container, before: null }
  const root: Root = {
    [ROOT_STATE]: { scheduler, rendered: null, scope },
    unmount: () => {
      assertOutsideRender("unmount")
      scheduler.dispose()

      if (container !== undefined && roots.get(container) === root) {
        roots.delete(container)
      }

      const { rendered } = root[ROOT_STATE]
      root[ROOT_STATE].rendered = null
      root[ROOT_STATE].scope = undefined
      unmount(rendered)
    },
  }

  if (container !== undefined) {
    roots.set(container, root)
  }

  try {
    root[ROOT_STATE].rendered = reconcile(scheduler, null, null, node, scope)
    scheduler.finishRender()
  } catch (error) {
    root.unmount()

    throw error
  }

  return root
}

export { mount }
