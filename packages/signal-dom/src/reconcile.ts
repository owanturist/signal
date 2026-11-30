import { type DomScope, createElement, insert, placeChildren, rangeScope, remove } from "./dom"
import { disposeProps, patchProps, patchRef, validateRef } from "./dom-props"
import { Instance } from "./instance"
import {
  type Child,
  type ComponentVNode,
  type HostVNode,
  type Key,
  type Props,
  isChildArray,
} from "./node"
import {
  type Rendered,
  type RenderedComponent,
  type RenderedFragment,
  type RenderedHost,
  type RenderedText,
  unmount,
} from "./rendered"
import type { Scheduler } from "./scheduler"

const TEXT = Symbol("text")
const FRAGMENT = Symbol("fragment")

function describeRendered(
  rendered: Rendered,
): null | readonly [type: unknown, key: undefined | Key] {
  if (rendered === null) {
    return null
  }

  if (rendered.kind === "text") {
    return [TEXT, undefined]
  }

  if (rendered.kind === "fragment") {
    return [FRAGMENT, undefined]
  }

  if (rendered.kind === "host") {
    return [rendered.node.tag, rendered.node.key]
  }

  return [rendered.instance.node.type, rendered.instance.node.key]
}

function describeChild(child: Child): null | readonly [type: unknown, key: undefined | Key] {
  if (child == null || typeof child === "boolean") {
    return null
  }

  if (typeof child === "string" || typeof child === "number") {
    return [TEXT, undefined]
  }

  if (isChildArray(child)) {
    return [FRAGMENT, undefined]
  }

  return [child.kind === "host" ? child.tag : child.type, child.key]
}

/**
 * Names the position of a sibling: by its key, or by its index among the siblings of its type.
 */
function createSlotNamer(): (type: unknown, key: undefined | Key) => string {
  const counts = new Map<unknown, number>()

  return (type, key) => {
    if (key !== undefined) {
      return `key:${key}`
    }

    const index = counts.get(type) ?? 0

    counts.set(type, index + 1)

    return `index:${index}`
  }
}

function indexPrevious(previous: ReadonlyArray<Rendered>): Map<unknown, Map<string, Rendered>> {
  const byType = new Map<unknown, Map<string, Rendered>>()
  const nameSlot = createSlotNamer()

  for (const rendered of previous) {
    const description = describeRendered(rendered)

    if (description !== null) {
      const [type, key] = description
      const slots = byType.get(type) ?? new Map<string, Rendered>()

      slots.set(nameSlot(type, key), rendered)
      byType.set(type, slots)
    }
  }

  return byType
}

function reconcileChildren(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: ReadonlyArray<Rendered>,
  next: ReadonlyArray<Child>,
  dom: DomScope | null,
): Array<Rendered> {
  const available = indexPrevious(previous)
  const taken = new Map<unknown, Set<string>>()
  const nameSlot = createSlotNamer()

  const children: Array<Rendered> = []

  function reconcileChild(child: Child): Rendered {
    const description = describeChild(child)

    if (description === null) {
      return null
    }

    const [type, key] = description
    const slot = nameSlot(type, key)
    const takenOfType = taken.get(type) ?? new Set<string>()

    if (takenOfType.has(slot)) {
      throw new Error(`Two siblings share the key ${String(key)}.`)
    }

    takenOfType.add(slot)
    taken.set(type, takenOfType)

    const match = available.get(type)?.get(slot) ?? null

    available.get(type)?.delete(slot)

    return reconcile(scheduler, parent, match, child, dom)
  }

  try {
    for (const child of next) {
      children.push(reconcileChild(child))
    }
  } catch (error) {
    for (const child of children) {
      unmount(child)
    }

    throw error
  } finally {
    for (const slots of available.values()) {
      for (const rest of slots.values()) {
        unmount(rest)
      }
    }
  }

  return children
}

function reconcileHost(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: Rendered,
  next: HostVNode,
  scope: DomScope | null,
): RenderedHost {
  const isSameHost =
    previous !== null &&
    previous.kind === "host" &&
    previous.node.tag === next.tag &&
    previous.node.key === next.key

  if (!isSameHost) {
    unmount(previous)
  }

  const dom = isSameHost ? previous.dom : createElement(scope, next)
  const before = isSameHost ? previous.node.props : {}

  let children: Array<Rendered> = []

  try {
    children = reconcileChildren(
      scheduler,
      parent,
      isSameHost ? previous.children : [],
      next.children,
      dom === null ? null : { parent: dom, before: null },
    )

    if (dom !== null) {
      commitHost(scheduler, dom, before, next.props, children, isSameHost ? null : scope)
    }

    return {
      kind: "host",
      node: next,
      children,
      dom,
    }
  } catch (error) {
    for (const child of children) {
      unmount(child)
    }

    if (dom !== null) {
      disposeProps(dom, before)
      remove(dom)
    }

    throw error
  }
}

function commitHost(
  scheduler: Scheduler,
  dom: Element,
  previous: Props,
  next: Props,
  children: ReadonlyArray<Rendered>,
  scope: DomScope | null,
): void {
  placeChildren(dom, children)
  // Form values, including select.value, apply after children have been reconciled.
  patchProps(scheduler, dom, previous, next)
  validateRef(next.ref)

  if (scope !== null) {
    // Custom elements connect with their properties and children already populated.
    insert(scope, dom)
  }

  if (!Object.is(previous.ref, next.ref)) {
    scheduler.scheduleRef(() => patchRef(dom, previous.ref, next.ref))
  }
}

function reconcileComponent(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: Rendered,
  next: ComponentVNode,
  dom: DomScope | null,
): RenderedComponent {
  if (
    previous !== null &&
    previous.kind === "component" &&
    previous.instance.node.type === next.type &&
    previous.instance.node.key === next.key
  ) {
    previous.instance.update(next)

    return previous
  }

  unmount(previous)

  const instance = new Instance(next, parent, scheduler, dom)

  try {
    instance.render()
  } catch (error) {
    instance.unmount()

    throw error
  }

  return { kind: "component", instance }
}

function reconcileFragment(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: Rendered,
  next: ReadonlyArray<Child>,
  scope: DomScope | null,
): RenderedFragment {
  const same = previous?.kind === "fragment"

  if (!same) {
    unmount(previous)
  }

  const anchor = same ? previous.anchor : (scope?.parent.ownerDocument.createComment("") ?? null)

  if (!same && scope !== null && anchor !== null) {
    insert(scope, anchor)
  }

  const dom = scope === null || anchor === null ? null : rangeScope(anchor, scope)
  let children: Array<Rendered> = []

  try {
    children = reconcileChildren(scheduler, parent, same ? previous.children : [], next, dom)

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

function reconcileText(previous: Rendered, value: string, dom: DomScope | null): RenderedText {
  const isSameText = previous?.kind === "text"
  const text = isSameText ? previous.dom : (dom?.parent.ownerDocument.createTextNode(value) ?? null)

  if (!isSameText) {
    unmount(previous)

    if (dom !== null && text !== null) {
      insert(dom, text)
    }
  } else if (text !== null && text.data !== value) {
    text.data = value
  }

  return { kind: "text", value, dom: text }
}

/**
 * Turns `next` into a rendered tree, reusing what `previous` rendered at the same position.
 */
function reconcile(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: Rendered,
  next: Child,
  dom: DomScope | null = null,
): Rendered {
  if (next == null || typeof next === "boolean") {
    unmount(previous)

    return null
  }

  if (typeof next === "string" || typeof next === "number") {
    return reconcileText(previous, String(next), dom)
  }

  if (isChildArray(next)) {
    return reconcileFragment(scheduler, parent, previous, next, dom)
  }

  return next.kind === "host"
    ? reconcileHost(scheduler, parent, previous, next, dom)
    : reconcileComponent(scheduler, parent, previous, next, dom)
}

export { reconcile }
