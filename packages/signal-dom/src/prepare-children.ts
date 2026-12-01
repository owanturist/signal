import type { DomScope } from "./dom"
import type { Instance, RenderContext } from "./instance"
import { type Child, type Key, isChildArray } from "./node"
import type { Plan, Preparation } from "./preparation"
import { isReadableSignal } from "./readable-signal"
import { prepare } from "./reconcile"
import { type Rendered, unmount } from "./rendered"
import type { Scheduler } from "./scheduler"
import { SignalChild } from "./signal-child"
import { type PromiseRecord, Suspension } from "./use"

const TEXT = Symbol("text")
const FRAGMENT = Symbol("fragment")

function describeRendered(
  rendered: Rendered,
): null | readonly [type: unknown, key: Key | undefined] {
  if (rendered === null) {
    return null
  }

  switch (rendered.kind) {
    case "text":
      return [TEXT, undefined]
    case "fragment":
      return [FRAGMENT, undefined]
    case "host":
      return [rendered.node.tag, rendered.node.key]
    case "component":
      return [rendered.instance.node.type, rendered.instance.node.key]
  }
}

function describeChild(child: Child): null | readonly [type: unknown, key: Key | undefined] {
  if (child == null || typeof child === "boolean") {
    return null
  }

  if (typeof child === "string" || typeof child === "number") {
    return [TEXT, undefined]
  }

  if (isChildArray(child)) {
    return [FRAGMENT, undefined]
  }

  if (isReadableSignal(child)) {
    return [SignalChild, undefined]
  }

  return [child.kind === "host" ? child.tag : child.type, child.key]
}

function createSlotNamer(): (type: unknown, key: Key | undefined) => string {
  const counts = new Map<unknown, number>()

  return (type, key) => {
    if (key !== undefined) {
      return `key:${typeof key}:${key}`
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

function prepareChildren(
  scheduler: Scheduler,
  parent: Instance | null,
  previous: ReadonlyArray<Rendered>,
  next: ReadonlyArray<Child>,
  context: RenderContext,
  preparation: Preparation,
): (dom: DomScope | null) => Array<Rendered> {
  const available = indexPrevious(previous)
  const taken = new Map<unknown, Set<string>>()
  const nameSlot = createSlotNamer()
  const plans: Array<Plan> = []
  const pending = new Set<PromiseRecord>()

  function prepareChild(child: Child): Plan {
    const description = describeChild(child)

    if (description === null) {
      return () => null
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

    return prepare(scheduler, parent, match, child, context, preparation)
  }

  for (const child of next) {
    try {
      plans.push(prepareChild(child))
    } catch (error) {
      if (!(error instanceof Suspension)) {
        throw error
      }

      for (const promise of error.promises) {
        pending.add(promise)
      }
    }
  }

  if (pending.size > 0) {
    throw new Suspension(pending)
  }

  return (dom) => {
    const children: Array<Rendered> = []

    try {
      for (const plan of plans) {
        children.push(plan(dom))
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
}

export { prepareChildren }
