import type { NativeElement } from "./node"
import type { Rendered } from "./rendered"

const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml"
const SVG_NAMESPACE = "http://www.w3.org/2000/svg"

type Container = DocumentFragment | Element

interface DomScope {
  readonly parent: Container
  readonly before: Node | null
}

function insert(scope: DomScope, node: Node): void {
  scope.parent.insertBefore(node, scope.before)
}

function remove(node: Node | null): void {
  node?.parentNode?.removeChild(node)
}

function isContainer(parent: ParentNode | null): parent is Container {
  return (
    parent !== null &&
    (parent.nodeType === parent.ELEMENT_NODE || parent.nodeType === parent.DOCUMENT_FRAGMENT_NODE)
  )
}

function rangeScope(anchor: Comment, fallback: DomScope): DomScope {
  const parent = anchor.parentNode

  // A mounted fragment may have been inserted into another container.
  return { parent: isContainer(parent) ? parent : fallback.parent, before: anchor }
}

function createElement(scope: DomScope | null, node: NativeElement): Element | null {
  if (scope === null) {
    return null
  }

  const { parent } = scope
  const namespace =
    node.tag === "svg" ||
    ("namespaceURI" in parent &&
      parent.namespaceURI === SVG_NAMESPACE &&
      parent.localName !== "foreignObject")
      ? SVG_NAMESPACE
      : HTML_NAMESPACE

  return namespace === HTML_NAMESPACE
    ? parent.ownerDocument.createElement(node.tag)
    : parent.ownerDocument.createElementNS(namespace, node.tag)
}

function* nodes(rendered: Rendered): Generator<Node> {
  if (rendered === null) {
    return
  }

  if (rendered.kind === "component") {
    yield* nodes(rendered.instance.output)

    if (rendered.instance.anchor !== null) {
      yield rendered.instance.anchor
    }
  } else if (rendered.kind === "fragment") {
    for (const child of rendered.children) {
      yield* nodes(child)
    }

    if (rendered.anchor !== null) {
      yield rendered.anchor
    }
  } else if (rendered.dom !== null) {
    yield rendered.dom
  }
}

/**
 * Moves retained nodes rather than recreating them. Component anchors also preserve
 * the positions of components whose current output is empty.
 */
function placeChildren(
  parent: Container,
  children: ReadonlyArray<Rendered>,
  before: Node | null = null,
): void {
  let cursor = before
  const ordered = children.flatMap((child) => [...nodes(child)])

  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    const node = ordered[index]

    if (node !== undefined) {
      if (node.parentNode !== parent || node.nextSibling !== cursor) {
        parent.insertBefore(node, cursor)
      }

      cursor = node
    }
  }
}

export type { Container, DomScope }
export { createElement, insert, placeChildren, rangeScope, remove }
