import { type DomScope, createElement, insert, placeChildren, remove } from "./dom"
import { disposeProps, patchProps, patchRef } from "./dom-props"
import { validateRef } from "./dom-refs"
import type { Instance, RenderContext } from "./instance"
import type { NativeElement, Props } from "./node"
import type { Plan, Preparation } from "./preparation"
import { prepareChildren } from "./prepare-children"
import { type Rendered, unmount } from "./rendered"
import type { Scheduler } from "./scheduler"

function prepareNativeElement(
  scheduler: Scheduler,
  parent: Instance | null,
  previous: Rendered,
  next: NativeElement,
  context: RenderContext,
  preparation: Preparation,
): Plan {
  const same =
    previous?.kind === "native" && previous.node.tag === next.tag && previous.node.key === next.key
  const childrenPlan = prepareChildren(
    scheduler,
    parent,
    same ? previous.children : [],
    next.children,
    context,
    preparation,
  )

  return (scope) => {
    if (!same) {
      unmount(previous)
    }

    const dom = same ? previous.dom : createElement(scope, next)
    const before = same ? previous.node.props : {}
    let children: Array<Rendered> = []

    try {
      children = childrenPlan(dom === null ? null : { parent: dom, before: null })

      if (dom !== null) {
        commitNativeElement(
          scheduler,
          dom,
          before,
          next.props,
          children,
          same ? null : scope,
          context,
        )
      }

      return { kind: "native", node: next, children, dom }
    } catch (error) {
      for (const child of children) {
        unmount(child)
      }

      if (dom !== null) {
        disposeProps(dom)
        remove(dom)
      }

      throw error
    }
  }
}

function commitNativeElement(
  scheduler: Scheduler,
  dom: Element,
  previous: Props,
  next: Props,
  children: ReadonlyArray<Rendered>,
  scope: DomScope | null,
  context: RenderContext,
): void {
  placeChildren(dom, children)
  patchProps(scheduler, dom, previous, next, context.errorBoundary, context.providers)
  validateRef(next.ref)

  if (scope !== null && dom.localName === "select" && "value" in next) {
    const value: unknown = Reflect.get(dom, "value")
    const hasSelection = Reflect.get(dom, "selectedIndex") !== -1

    // Connecting the select can apply native default selection. Restore control before refs.
    scheduler.scheduleRef(() => {
      if (hasSelection) {
        Reflect.set(dom, "value", value)
      } else {
        Reflect.set(dom, "selectedIndex", -1)
      }
    })
  }

  if (scope !== null) {
    insert(scope, dom)
  }

  if (!Object.is(previous.ref, next.ref)) {
    scheduler.scheduleRef(() => patchRef(dom, previous.ref, next.ref))
  }
}

export { prepareNativeElement }
