import type { ReadableSignal } from "@owanturist/signal"

import type { Ref } from "./dom-refs"

/**
 * Identifies a node among its siblings, or a scope created with `keyed`.
 */
type Key = number | string

/**
 * Anything a component can render. `null`, `undefined` and booleans render nothing.
 * Readable signals update their own rendered region when their value changes.
 */
type Child =
  | boolean
  | null
  | number
  | string
  | undefined
  | VNode
  | ReadonlyArray<Child>
  | ReadableSignal<Child>

type Props = Readonly<Record<string, unknown>>

/**
 * A component renders from a single props object. Pass it to `h` or use JSX to
 * create a node; the renderer calls it only when that node is included in the output.
 */
type Component<TProps = Props> = (props: TProps) => Child

interface Attributes {
  readonly children?: Child
}

interface HostAttributes<TElement extends Element = Element> extends Attributes {
  readonly ref?: Ref<TElement> | null
}

type ElementForTag<TTag extends string> = TTag extends keyof HTMLElementTagNameMap
  ? HTMLElementTagNameMap[TTag]
  : TTag extends keyof SVGElementTagNameMap
    ? SVGElementTagNameMap[TTag]
    : string extends TTag
      ? Element
      : HTMLElement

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
  readonly props: Props
  // set by `keyed`
  readonly key: undefined | Key
  /**
   * Renders the component with the props it was created with.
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
 * Creates a virtual node from an HTML tag or a component function.
 * Component functions run when the renderer includes their node in the output.
 */
function h<TTag extends string>(
  tag: TTag,
  props?: (Props & HostAttributes<ElementForTag<TTag>>) | null,
  ...children: ReadonlyArray<Child>
): HostVNode
function h(component: () => Child): ComponentVNode
function h<TProps>(
  component: Component<TProps>,
  props: TProps & Attributes,
  ...children: ReadonlyArray<Child>
): ComponentVNode
function h<TProps>(
  type: string | Component<TProps>,
  props: (TProps & Attributes) | null,
  ...children: ReadonlyArray<Child>
): VNode
function h<TProps>(
  type: string | Component<TProps>,
  props?: (TProps & Attributes) | null,
  ...children: ReadonlyArray<Child>
): VNode {
  const { children: suppliedChildren, ...attributes } = props ?? {}
  const content =
    children.length === 0 ? suppliedChildren : children.length === 1 ? children[0] : children

  if (typeof type === "function") {
    const supplied = content === undefined ? attributes : { ...attributes, children: content }
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: overloads validate component props before reserved attributes are removed
    const values = supplied as TProps

    return { kind: "component", type, props: supplied, key: undefined, render: () => type(values) }
  }

  return {
    kind: "host",
    tag: type,
    key: undefined,
    props: attributes,
    children: content === undefined ? [] : isChildArray(content) ? content : [content],
  }
}

function isChildArray(child: Child): child is ReadonlyArray<Child> {
  return Array.isArray(child)
}

/**
 * Groups children without adding an HTML element.
 */
const Fragment = ({ children }: { readonly children?: Child }): Child => children

function div(
  props?: Props & HostAttributes<HTMLDivElement>,
  children?: ReadonlyArray<Child>,
): HostVNode {
  return h("div", props, children)
}

function span(
  props?: Props & HostAttributes<HTMLSpanElement>,
  children?: ReadonlyArray<Child>,
): HostVNode {
  return h("span", props, children)
}

function button(
  props?: Props & HostAttributes<HTMLButtonElement>,
  children?: ReadonlyArray<Child>,
): HostVNode {
  return h("button", props, children)
}

export type {
  Attributes,
  Child,
  Component,
  ComponentVNode,
  ElementForTag,
  HostAttributes,
  HostVNode,
  Key,
  Props,
  VNode,
}
export { Fragment, button, div, h, isChildArray, isVNode, span }
