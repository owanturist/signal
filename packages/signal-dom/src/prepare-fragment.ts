import { insert, placeChildren, remove } from "./dom"
import type { Instance, RenderContext } from "./instance"
import type { Child } from "./node"
import type { Plan, Preparation } from "./preparation"
import { prepareChildren } from "./prepare-children"
import { type Rendered, unmount } from "./rendered"
import type { Scheduler } from "./scheduler"

function prepareFragment(
  scheduler: Scheduler,
  parent: Instance | null,
  previous: Rendered,
  next: ReadonlyArray<Child>,
  context: RenderContext,
  preparation: Preparation,
): Plan {
  const same = previous?.kind === "fragment"
  const childrenPlan = prepareChildren(
    scheduler,
    parent,
    same ? previous.children : [],
    next,
    context,
    preparation,
  )

  return (scope) => {
    if (!same) {
      unmount(previous)
    }

    const anchor = same ? previous.anchor : (scope?.parent.ownerDocument.createComment("") ?? null)

    if (scope !== null && anchor !== null) {
      insert(scope, anchor)
    }

    const dom = scope === null || anchor === null ? null : { parent: scope.parent, before: anchor }
    let children: Array<Rendered> = []

    try {
      children = childrenPlan(dom)

      if (dom !== null) {
        placeChildren(dom.parent, children, dom.before)
      }

      return { kind: "fragment", children, anchor }
    } catch (error) {
      for (const child of children) {
        unmount(child)
      }

      remove(anchor)

      throw error
    }
  }
}

export { prepareFragment }
