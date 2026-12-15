import { type DomScope, createElement } from "./dom"
import { elementContent, patchUnsafeHTML } from "./dom-html"
import { patchProps, patchRef } from "./dom-props"
import { validateRef } from "./dom-refs"
import { isSelect } from "./dom-select"
import type { Instance, RenderContext } from "./instance"
import type { NativeElement, Props } from "./node"
import { hostScope } from "./portal-range"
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
  const html = next.props.unsafeHTML ?? undefined
  if (html !== undefined && typeof html !== "string") {
    throw new TypeError('The "unsafeHTML" prop must be a string, null, or undefined.')
  }

  const before = same ? previous.node.props : {}
  const beforeHTML = before.unsafeHTML ?? undefined
  const clearHTML = html === undefined && beforeHTML !== undefined
  const setHTML = html !== undefined && beforeHTML !== html
  const childrenPlan = prepareChildren(
    scheduler,
    parent,
    same ? previous.children : [],
    html === undefined ? next.children : [],
    context,
    preparation,
  )

  const { commit } = preparation

  return (scope) => {
    if (!same) {
      commit.remove(previous)
    }

    const dom = same ? previous.dom : createElement(scope, next)
    if (dom === null) {
      return { kind: "native", node: next, children: childrenPlan(null), dom }
    }

    if (isSelect(dom)) {
      // Native insertion and later portaled options can change the selection during this commit.
      commit.changeOptions(dom)
    }

    const target = elementContent(dom)
    if (clearHTML) {
      patchUnsafeHTML(dom, target, "", commit)
    }
    const children = childrenPlan(hostScope(target))
    if (setHTML) {
      patchUnsafeHTML(dom, target, html, commit)
    }
    commit.place(hostScope(target), children)
    commitNativeElement(
      scheduler,
      dom,
      before,
      next.props,
      same ? null : scope,
      context,
      preparation,
    )
    return { kind: "native", node: next, children, dom }
  }
}

function commitNativeElement(
  scheduler: Scheduler,
  dom: Element,
  previous: Props,
  next: Props,
  scope: DomScope | null,
  context: RenderContext,
  preparation: Preparation,
): void {
  const { commit } = preparation
  patchProps(scheduler, dom, previous, next, context.errorBoundary, context.providers, preparation)
  validateRef(next.ref)

  if (scope !== null) {
    commit.insert(scope, dom)
  }

  if (!Object.is(previous.ref, next.ref)) {
    scheduler.scheduleRef(() => patchRef(dom, previous.ref, next.ref))
  }
}

export { prepareNativeElement }
