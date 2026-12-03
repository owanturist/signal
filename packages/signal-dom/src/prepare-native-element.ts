import { type DomScope, createElement } from "./dom"
import { patchProps, patchRef } from "./dom-props"
import { validateRef } from "./dom-refs"
import type { Instance, RenderContext } from "./instance"
import type { NativeElement, Props } from "./node"
import type { Plan, Preparation } from "./preparation"
import { prepareChildren } from "./prepare-children"
import type { Rendered } from "./rendered"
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

  const { commit } = preparation

  return (scope) => {
    if (!same) {
      commit.remove(previous)
    }

    const dom = same ? previous.dom : createElement(scope, next)
    const before = same ? previous.node.props : {}

    if (same && dom?.localName === "select") {
      // Changing the options can change selection before the select props are patched.
      // biome-ignore lint/nursery/noUnsafeTypeAssertion: A native select exposes its options collection.
      const select = dom as HTMLSelectElement
      const selected = Array.from(select.options).filter((option) => option.selected)

      commit.record(() => {
        select.selectedIndex = -1

        for (const option of selected) {
          option.selected = true
        }
      })
    }

    const children = childrenPlan(dom === null ? null : { parent: dom, before: null })

    if (dom !== null) {
      commitNativeElement(
        scheduler,
        dom,
        before,
        next.props,
        children,
        same ? null : scope,
        context,
        preparation,
      )
    }

    return { kind: "native", node: next, children, dom }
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
  preparation: Preparation,
): void {
  const { commit } = preparation
  commit.place({ parent: dom, before: null }, children)
  patchProps(scheduler, dom, previous, next, context.errorBoundary, context.providers, preparation)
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
    commit.insert(scope, dom)
  }

  if (!Object.is(previous.ref, next.ref)) {
    scheduler.scheduleRef(() => patchRef(dom, previous.ref, next.ref))
  }
}

export { prepareNativeElement }
