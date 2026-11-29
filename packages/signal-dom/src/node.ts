/**
 * Identifies a node among its siblings, or a scope created with `keyed`.
 */
type Key = number | string

/**
 * Anything a component can render. `null`, `undefined` and booleans render nothing.
 */
type Child = boolean | null | number | string | undefined | VNode

type Props = Readonly<Record<string, unknown>>

interface HostVNode {
  readonly kind: "host"
  readonly tag: string
  // set by `keyed`
  readonly key: undefined | Key
  readonly props: Props
  readonly children: ReadonlyArray<Child>
}

interface ComponentVNode {
  readonly kind: "component"
  /**
   * The component definition, compared by identity when reconciling.
   */
  readonly type: object
  // set by `keyed`
  readonly key: undefined | Key
  /**
   * Renders the component with the arguments it was created with.
   */
  readonly render: () => Child
}

type VNode = ComponentVNode | HostVNode

function isVNode(value: unknown): value is VNode {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value.kind === "host" || value.kind === "component")
  )
}

/**
 * Describes a DOM element. The renderer creates and retains its actual DOM node.
 */
function h(tag: string, props: Props = {}, children: ReadonlyArray<Child> = []): HostVNode {
  return { kind: "host", tag, key: undefined, props, children }
}

function div(props?: Props, children?: ReadonlyArray<Child>): HostVNode {
  return h("div", props, children)
}

function span(props?: Props, children?: ReadonlyArray<Child>): HostVNode {
  return h("span", props, children)
}

function button(props?: Props, children?: ReadonlyArray<Child>): HostVNode {
  return h("button", props, children)
}

export type { Child, ComponentVNode, HostVNode, Key, Props, VNode }
export { button, div, h, isVNode, span }
