import { type DomScope, isContainer } from "./dom"
import { assertOutsideRender } from "./execution"
import type { Node } from "./node"
import { reconcile } from "./reconcile"
import type { Rendered } from "./rendered"
import { ROOT_STATE, type Root } from "./root"

function currentScope(scope: DomScope, rendered: Rendered): DomScope {
  const end =
    rendered?.kind === "component"
      ? rendered.instance.anchor
      : rendered?.kind === "fragment"
        ? rendered.anchor
        : rendered?.dom
  const parent = end?.parentNode ?? null

  // A document fragment's contents can move into another container.
  if (end != null && isContainer(parent)) {
    return { parent, before: end.nextSibling }
  }

  return scope.before === null || scope.before.parentNode === scope.parent
    ? scope
    : { parent: scope.parent, before: null }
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
  state.rendered = reconcile(scheduler, null, rendered, node, target)
  state.scope = target
  scheduler.finishRender()
}

export { rerender }
