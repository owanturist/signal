import type { Instance, RenderContext } from "./instance"
import type { Node } from "./node"
import type { Plan, Preparation } from "./preparation"
import { prepareChildren } from "./prepare-children"
import type { Rendered } from "./rendered"
import type { Scheduler } from "./scheduler"

function prepareFragment(
  scheduler: Scheduler,
  parent: Instance | null,
  previous: Rendered,
  next: ReadonlyArray<Node>,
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

  const { commit } = preparation

  return (scope) => {
    if (!same) {
      commit.remove(previous)
    }

    const anchor = same ? previous.anchor : (scope?.parent.ownerDocument.createComment("") ?? null)
    const dom = scope === null || anchor === null ? null : { parent: scope.parent, before: anchor }

    if (scope !== null && anchor !== null) {
      commit.insert(scope, anchor)
    }

    const children = childrenPlan(dom)

    if (dom !== null) {
      commit.place(dom, children)
    }

    return { kind: "fragment", children, anchor }
  }
}

export { prepareFragment }
