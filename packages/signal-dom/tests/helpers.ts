import { onTestFinished } from "vitest"

import { type Child, type Root, type Snapshot, act, mount, snapshot } from "../src"

function render(node: Child, options: { container?: HTMLElement } = {}) {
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

export { render, text }
