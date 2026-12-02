import type { IntrinsicElements as RegisteredElements } from "./dom-attributes"
import { type Component, type Element as RenderElement, createElementUnchecked } from "./node"

// biome-ignore lint/style/noNamespace: TypeScript discovers JSX types through this namespace
// biome-ignore lint/style/useNamingConvention: JSX is the namespace required by TypeScript
declare namespace JSX {
  type Element = RenderElement
  type ElementType = keyof IntrinsicElements | Component<never>

  interface ElementChildrenAttribute {
    children: unknown
  }

  // Enables excess-prop checks for zero-argument components without reserving props.
  type IntrinsicAttributes = Record<never, never>

  interface IntrinsicElements extends RegisteredElements {}
}

/**
 * Creates a JSX node through `h`, without running component functions.
 */
function jsx<TProps>(
  type: string | Component<TProps>,
  props: TProps | null,
  key?: unknown,
): RenderElement {
  if (key === undefined) {
    return createElementUnchecked(type, props)
  }

  // The automatic JSX transform extracts `key`; restore it as an ordinary prop.
  const values = { ...props, key }

  return createElementUnchecked(type, values)
}

export { Fragment } from "./node"
export type { JSX }
export { jsx, jsx as jsxs }
