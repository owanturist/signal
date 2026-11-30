import { type Attributes, type Component, type Props, type VNode, h } from "./node"

// biome-ignore lint/style/noNamespace: TypeScript discovers JSX types through this namespace
// biome-ignore lint/style/useNamingConvention: JSX is the namespace required by TypeScript
declare namespace JSX {
  type Element = VNode
  type ElementType = string | Component<never>

  interface ElementChildrenAttribute {
    children: unknown
  }

  interface IntrinsicElements {
    [tag: string]: Props & Attributes
  }
}

/**
 * Creates a JSX node through `h`, without running component functions.
 */
function jsx<TProps>(
  type: string | Component<TProps>,
  props: (TProps & Attributes) | null,
  key?: unknown,
): VNode {
  if (key === undefined) {
    return h(type, props)
  }

  // The automatic JSX transform extracts `key`; restore it as an ordinary prop.
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: JSX checks component props before extracting key into a separate argument
  const values = { ...props, key } as unknown as TProps & Attributes

  return h(type, values)
}

export { Fragment } from "./node"
export type { JSX }
export { jsx, jsx as jsxs }
