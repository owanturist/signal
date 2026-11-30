import type { HostSnapshot, Root, Snapshot } from "../src"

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
  return textOf(root.tree())
}

function findByText(snapshot: null | Snapshot, label: string): undefined | HostSnapshot {
  if (snapshot === null || typeof snapshot === "string") {
    return undefined
  }

  if (!("children" in snapshot)) {
    for (const child of snapshot) {
      const found = findByText(child, label)

      if (found !== undefined) {
        return found
      }
    }

    return undefined
  }

  for (const child of snapshot.children) {
    const found = findByText(child, label)

    if (found !== undefined) {
      return found
    }
  }

  return textOf(snapshot) === label ? snapshot : undefined
}

/**
 * Calls the `onClick` of the innermost node whose text is `label`.
 */
function click(root: Root, label: string): void {
  const onClick = findByText(root.tree(), label)?.props.onClick

  if (typeof onClick !== "function") {
    throw new Error(`No clickable node with the text "${label}"`)
  }

  onClick()
}

export { click, text }
