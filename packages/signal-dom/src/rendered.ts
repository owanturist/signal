import { remove } from "./dom"
import { disposeProps } from "./dom-props"
import type { Instance } from "./instance"
import type { HostVNode } from "./node"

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

interface RenderedFragment {
  readonly kind: "fragment"
  readonly children: ReadonlyArray<Rendered>
  readonly anchor: Comment | null
}

/**
 * What a node turned into: text, a host node with rendered children, or a component instance.
 */
type Rendered = null | RenderedComponent | RenderedFragment | RenderedHost | RenderedText

function unmount(rendered: Rendered): void {
  if (rendered === null) {
    return
  }

  if (rendered.kind === "component") {
    rendered.instance.unmount()
  } else if (rendered.kind === "host" || rendered.kind === "fragment") {
    for (const child of rendered.children) {
      unmount(child)
    }

    if (rendered.kind === "host") {
      if (rendered.dom !== null) {
        disposeProps(rendered.dom, rendered.node.props)
      }

      remove(rendered.dom)
    } else {
      remove(rendered.anchor)
    }
  } else {
    remove(rendered.dom)
  }
}

export type { Rendered, RenderedComponent, RenderedFragment, RenderedHost, RenderedText }
export { unmount }
