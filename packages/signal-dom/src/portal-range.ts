import type { Container, DomScope } from "./dom"

// The markers travel with the DOM when a DocumentFragment is inserted elsewhere.
const starts = new WeakSet<Node>()
const targets = new WeakSet<Container>()
let hasMovableRanges = false

function createPortalRange(target: Container): { start: Comment; anchor: Comment } {
  const start = target.ownerDocument.createComment("")
  const anchor = target.ownerDocument.createComment("")
  starts.add(start)
  targets.add(target)
  if (target.nodeType === target.DOCUMENT_FRAGMENT_NODE && !("host" in target)) {
    hasMovableRanges = true
  }
  return { start, anchor }
}

/** Ordinary host children precede the first range owned by a portal. */
function hostScope(parent: Container): DomScope {
  if (!(hasMovableRanges || targets.has(parent))) {
    return { parent, before: null }
  }
  let before = parent.firstChild
  while (before !== null && !starts.has(before)) {
    before = before.nextSibling
  }
  return { parent, before }
}

export { createPortalRange, hostScope }
