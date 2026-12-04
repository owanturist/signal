import type { Container } from "./dom"
import type { Component, Node } from "./node"

interface PortalProps {
  /** The DOM destination. Passing null unmounts the portal's children. */
  readonly target: Container | null
  readonly children?: Node
}

/** Renders children into the target with the originating tree's context and lifecycle. */
const Portal: Component<PortalProps> = ({ children }) => children

export type { PortalProps }
export { Portal }
