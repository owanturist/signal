import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import type { EffectSlot } from "./effect-slot"
import type { Child, ComponentVNode, HostVNode, Key, Props } from "./node"
import { runAsOwner } from "./owner"
import { runWithMonitor } from "./read"
import type { Scheduler } from "./scheduler"

type Slot =
  | EffectSlot
  | {
      readonly kind: "ref"
      readonly value: unknown
    }

interface RenderedHost {
  readonly kind: "host"
  readonly node: HostVNode
  readonly children: ReadonlyArray<Rendered>
}

interface RenderedComponent {
  readonly kind: "component"
  readonly instance: Instance
}

/**
 * What a node turned into: text, a host node with rendered children, or a component instance.
 */
type Rendered = null | RenderedComponent | RenderedHost | string

interface HostSnapshot {
  readonly tag: string
  readonly props: Props
  readonly children: ReadonlyArray<Snapshot>
}

/**
 * A plain copy of the rendered host nodes and text, with the components flattened away.
 */
type Snapshot = HostSnapshot | string

const TEXT = Symbol("text")

/**
 * A mounted component. It re-renders when a signal it read changes,
 * and it keeps the refs and effects of its `use*` calls by their identities.
 */
class Instance {
  public readonly depth: number
  public output: Rendered = null
  public isMounted = true

  private readonly factory = new MonitorFactory()
  private readonly disconnect: VoidFunction
  private readonly slots = new Map<string, Slot>()
  // identities used by the current render
  private readonly marked = new Set<string>()

  public constructor(
    public node: ComponentVNode,
    parent: null | Instance,
    public readonly scheduler: Scheduler,
  ) {
    this.depth = parent === null ? 0 : parent.depth + 1
    this.disconnect = this.factory.connect(() => {
      this.scheduler.scheduleRender(this)
    })
  }

  public render(): void {
    this.scheduler.unscheduleRender(this)
    this.marked.clear()

    const next = runWithMonitor(
      // a fresh monitor drops the previous render's dependencies
      this.factory.create(),
      () => runAsOwner({ instance: this, scope: [] }, this.node.render),
    )

    this.output = reconcile(this.scheduler, this, this.output, next)
    this.commit()
  }

  public update(node: ComponentVNode): void {
    this.node = node
    this.render()
  }

  /**
   * Marks `identity` as used by the current render and returns its slot, if any.
   */
  public claim(identity: string): undefined | Slot {
    if (this.marked.has(identity)) {
      throw new Error(
        `The identity ${identity} is used twice in one render. Give each call its own id, or wrap repeated calls in key().`,
      )
    }

    this.marked.add(identity)

    return this.slots.get(identity)
  }

  public store(identity: string, slot: Slot): void {
    this.slots.set(identity, slot)
  }

  public unmount(): void {
    this.isMounted = false
    this.scheduler.unscheduleRender(this)
    this.disconnect()
    unmount(this.output)

    for (const slot of this.slots.values()) {
      if (slot.kind === "effect") {
        slot.dispose()
      }
    }

    this.slots.clear()
  }

  /**
   * Drops what the render didn't use, then commits the remaining effects.
   */
  private commit(): void {
    for (const [identity, slot] of this.slots) {
      if (!this.marked.has(identity)) {
        if (slot.kind === "effect") {
          slot.dispose()
        }

        this.slots.delete(identity)
      }
    }

    for (const slot of this.slots.values()) {
      if (slot.kind === "effect") {
        slot.commit()
      }
    }
  }
}

function unmount(rendered: Rendered): void {
  if (rendered === null || typeof rendered === "string") {
    return
  }

  if (rendered.kind === "component") {
    rendered.instance.unmount()
  } else {
    for (const child of rendered.children) {
      unmount(child)
    }
  }
}

function describeRendered(
  rendered: Rendered,
): null | readonly [type: unknown, key: undefined | Key] {
  if (rendered === null) {
    return null
  }

  if (typeof rendered === "string") {
    return [TEXT, undefined]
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
): Array<Rendered> {
  const available = indexPrevious(previous)
  const taken = new Map<unknown, Set<string>>()
  const nameSlot = createSlotNamer()

  const children = next.map((child) => {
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

    return reconcile(scheduler, parent, match, child)
  })

  for (const slots of available.values()) {
    for (const rest of slots.values()) {
      unmount(rest)
    }
  }

  return children
}

function reconcileHost(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: Rendered,
  next: HostVNode,
): RenderedHost {
  const isSameHost =
    previous !== null &&
    typeof previous !== "string" &&
    previous.kind === "host" &&
    previous.node.tag === next.tag

  if (!isSameHost) {
    unmount(previous)
  }

  return {
    kind: "host",
    node: next,
    children: reconcileChildren(
      scheduler,
      parent,
      isSameHost ? previous.children : [],
      next.children,
    ),
  }
}

function reconcileComponent(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: Rendered,
  next: ComponentVNode,
): RenderedComponent {
  if (
    previous !== null &&
    typeof previous !== "string" &&
    previous.kind === "component" &&
    previous.instance.node.type === next.type &&
    previous.instance.node.key === next.key
  ) {
    previous.instance.update(next)

    return previous
  }

  unmount(previous)

  const instance = new Instance(next, parent, scheduler)

  instance.render()

  return { kind: "component", instance }
}

/**
 * Turns `next` into a rendered tree, reusing what `previous` rendered at the same position.
 */
function reconcile(
  scheduler: Scheduler,
  parent: null | Instance,
  previous: Rendered,
  next: Child,
): Rendered {
  if (next == null || typeof next === "boolean") {
    unmount(previous)

    return null
  }

  if (typeof next === "string" || typeof next === "number") {
    unmount(previous)

    return String(next)
  }

  return next.kind === "host"
    ? reconcileHost(scheduler, parent, previous, next)
    : reconcileComponent(scheduler, parent, previous, next)
}

function snapshot(rendered: Rendered): null | Snapshot {
  if (rendered === null || typeof rendered === "string") {
    return rendered
  }

  if (rendered.kind === "component") {
    return snapshot(rendered.instance.output)
  }

  return {
    tag: rendered.node.tag,
    props: rendered.node.props,
    children: rendered.children.flatMap((child) => snapshot(child) ?? []),
  }
}

export type { HostSnapshot, Rendered, Slot, Snapshot }
export { Instance, reconcile, snapshot, unmount }
