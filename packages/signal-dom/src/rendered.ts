import { remove } from "./dom"
import { disposeProps } from "./dom-props"
import type { Instance } from "./instance"
import type { HostVNode, Props } from "./node"

interface RenderedHost {
  readonly kind: "host"
  readonly node: HostVNode
  readonly children: ReadonlyArray<Rendered>
  readonly dom: Element | null
}

interface RenderedText {
  readonly kind: "text"
  readonly value: string
  readonly dom: Text | null
}

interface RenderedComponent {
  readonly kind: "component"
  readonly instance: Instance
}

/**
 * What a node turned into: text, a host node with rendered children, or a component instance.
 */
type Rendered = null | RenderedComponent | RenderedHost | RenderedText

interface HostSnapshot {
  readonly tag: string
  readonly props: Props
  readonly children: ReadonlyArray<Snapshot>
}

/**
 * A plain copy of the rendered host nodes and text, with the components flattened away.
 */
type Snapshot = HostSnapshot | string

function unmount(rendered: Rendered): void {
  if (rendered === null) {
    return
  }

  if (rendered.kind === "component") {
    rendered.instance.unmount()
  } else if (rendered.kind === "host") {
    for (const child of rendered.children) {
      unmount(child)
    }

    if (rendered.dom !== null) {
      disposeProps(rendered.dom, rendered.node.props)
    }

    remove(rendered.dom)
  } else {
    remove(rendered.dom)
  }
}

function snapshot(rendered: Rendered): null | Snapshot {
  if (rendered === null) {
    return rendered
  }

  if (rendered.kind === "text") {
    return rendered.value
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

export type { HostSnapshot, Rendered, RenderedComponent, RenderedHost, RenderedText, Snapshot }
export { snapshot, unmount }
