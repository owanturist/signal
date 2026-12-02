import { jsx } from "./jsx-runtime"
import type { Component, Element } from "./node"

/**
 * Accepts development metadata while sharing the production node factory.
 */
function jsxDEV<TProps>(
  type: string | Component<TProps>,
  props: TProps | null,
  key?: unknown,
  ..._development: ReadonlyArray<unknown>
): Element {
  return jsx(type, props, key)
}

export type { JSX } from "./jsx-runtime"
export { Fragment } from "./node"
export { jsxDEV }
