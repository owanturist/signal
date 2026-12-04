import type { Commit } from "./commit"
import { type Container, rangeScope } from "./dom"
import type { Instance, RenderContext } from "./instance"
import type { Node } from "./node"
import { createPortalRange } from "./portal-range"
import type { Plan, Preparation } from "./preparation"
import { prepare } from "./reconcile"
import { type Rendered, portals } from "./rendered"

function preparePortal(
  instance: Instance,
  target: Container | null,
  children: Node,
  context: RenderContext,
  preparation: Preparation,
): Plan {
  const previous = instance.output
  const { commit } = preparation
  if (target === null) {
    return () => {
      commit.remove(previous)
      return null
    }
  }

  const retained = previous?.kind === "portal" && previous.target === target ? previous : null
  if (retained?.anchor?.parentNode === null) {
    throw new Error('Cannot update "Portal" because its target was cleared.')
  }

  const plan = prepare(
    instance.scheduler,
    instance,
    retained?.content ?? null,
    children,
    context,
    preparation,
  )

  return (source) => {
    if (retained === null) {
      commit.remove(previous)
    }

    const { start, anchor } =
      retained ?? (source === null ? { start: null, anchor: null } : createPortalRange(target))
    const destination = { parent: target, before: null }
    if (start !== null && anchor !== null && retained === null) {
      commit.insert(destination, start)
      commit.insert(destination, anchor)
    }
    const scope = anchor === null ? null : rangeScope(anchor, destination)
    const content = plan(scope)
    if (scope !== null) {
      commit.place(scope, [content])
    }
    return { kind: "portal", target, start, anchor, content }
  }
}

/** Leave each destination anchor in place so the next successful portal commit restores its range. */
function hidePortals(rendered: Rendered, commit: Commit): void {
  for (const { anchor, content } of portals(rendered)) {
    if (anchor !== null) {
      const storage = anchor.ownerDocument.createDocumentFragment()
      commit.place({ parent: storage, before: null }, [content])
    }
  }
}

export { hidePortals, preparePortal }
