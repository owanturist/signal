import { type DomScope, isContainer } from "./dom"
import { assertOutsideRender } from "./execution"
import type { Node } from "./node"
import { hostScope } from "./portal-range"
import { reconcile } from "./reconcile"
import { type Rendered, unmount } from "./rendered"
import { ROOT_STATE, type Root } from "./root"

function currentScope(scope: DomScope, rendered: Rendered): DomScope {
  const end =
    rendered?.kind === "component"
      ? rendered.instance.anchor
      : rendered?.kind === "fragment"
        ? rendered.anchor
        : rendered && "dom" in rendered
          ? rendered.dom
          : null
  const parent = end?.parentNode ?? null

  // A document fragment's contents can move into another container.
  if (end != null && isContainer(parent)) {
    return { parent, before: end.nextSibling }
  }

  return scope.before?.parentNode === scope.parent ? scope : hostScope(scope.parent)
}

/**
 * Supplies new output to an existing root during a test, preserving matching
 * DOM nodes and component state. Use with `act` to settle queued reactive work.
 */
function rerender(root: Root, node: Node): void {
  assertOutsideRender("rerender")

  const state = root[ROOT_STATE]
  const { scope, rendered, scheduler } = state

  if (scope === undefined) {
    throw new Error('Cannot call "rerender" on an unmounted root.')
  }

  const target = scope === null ? null : currentScope(scope, rendered)
  const updated = reconcile(scheduler, null, rendered, node, target)
  if (state.scope === undefined) {
    // A departing ref or effect can unmount the root while the replacement is committing.
    unmount(updated)
  } else {
    state.rendered = updated
    state.scope = target
  }
  scheduler.finishRender()
}

export { rerender }
