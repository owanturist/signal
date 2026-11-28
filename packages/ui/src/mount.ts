import { type Snapshot, reconcile, snapshot, unmount } from "./instance"
import type { Child } from "./node"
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

/**
 * Renders `node` and keeps it up to date until `unmount` is called.
 */
function mount(node: Child): Root {
  const scheduler = new Scheduler()
  let rendered = reconcile(scheduler, null, null, node)

  return {
    tree: () => snapshot(rendered),
    flush: () => scheduler.flush(),
    unmount: () => {
      scheduler.dispose()
      unmount(rendered)
      rendered = null
    },
  }
}

export type { Root }
export { mount }
