import { onTestFinished } from "vitest"

import { type Node, type Root, type Snapshot, act, mount, rerender, snapshot } from "../src"

function render(node: Node, options: { container?: HTMLElement } = {}) {
  const container = options.container ?? document.createElement("main")
  let root: Root

  if (container.parentNode === null) {
    document.body.append(container)
  }

  try {
    root = mount(node, container)
  } catch (error) {
    container.remove()
    throw error
  }

  onTestFinished(() => {
    try {
      root.unmount()
    } finally {
      container.remove()
    }
  })

  function scopedAct(action: () => PromiseLike<unknown>): Promise<void>
  function scopedAct(action: VoidFunction): void
  function scopedAct(action: VoidFunction | (() => PromiseLike<unknown>)): void | Promise<void> {
    return act(root, action)
  }

  return {
    act: scopedAct,
    container,
    rerender: (next: Node) => scopedAct(() => rerender(root, next)),
    root,
    unmount: root.unmount,
  }
}

function textOf(snapshot: null | Snapshot): string {
  if (snapshot === null) {
    return ""
  }

  if (typeof snapshot === "string") {
    return snapshot
  }

  if (!("children" in snapshot)) {
    return snapshot.map(textOf).join("")
  }

  return snapshot.children.map(textOf).join("")
}

/**
 * The text of everything rendered, like the DOM's `textContent`.
 */
function text(root: Root): string {
  return textOf(snapshot(root))
}

interface Deferred<TValue> {
  readonly promise: Promise<TValue>
  readonly resolve: (value: TValue | PromiseLike<TValue>) => void
  readonly reject: (error: unknown) => void
}

function deferred<TValue>(): Deferred<TValue> {
  let resolve: Deferred<TValue>["resolve"] = () => undefined
  let reject: Deferred<TValue>["reject"] = () => undefined
  const promise = new Promise<TValue>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })

  return { promise, resolve, reject }
}

export { type Deferred, deferred, render, text }
