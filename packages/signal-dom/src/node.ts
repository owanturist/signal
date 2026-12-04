import type { ReadableSignal } from "@owanturist/signal"

import type { HTMLAttributes } from "./dom-attributes"
import type { JSX } from "./jsx-runtime"

/**
 * Identifies a node among its siblings, or a scope created with `keyed`.
 */
type Key = number | string

/**
 * Any renderable value: elements, text, signals, nested arrays, or empty values.
 * Accepted as element children, component output, or root content.
 * `null`, `undefined` and booleans render nothing.
 * Signals update their own rendered region when their value changes.
 */
type Node =
  | boolean
  | null
  | number
  | string
  | undefined
  | Element
  | ReadonlyArray<Node>
  | ReadableSignal<Node>

type Props = Readonly<Record<string, unknown>>

// Using the same plain function type in h's constraint and parameter preserves generic prop inference.
type ComponentRender<TProps> = (props: TProps) => Node

/**
 * A component renders from a single props object. Pass it to `h` or use JSX to
 * create a node; the renderer calls it only when that node is included in the output.
 * Children are accepted only when explicitly included in TProps.
 */
interface Component<TProps = Record<string, never>> extends ComponentRender<TProps> {
  /** An optional, writable name used in diagnostics. */
  displayName?: string
}

function getComponentName(value: object): string {
  if (typeof value !== "function") {
    return ""
  }

  const displayName = "displayName" in value ? value.displayName : undefined

  return (typeof displayName === "string" && displayName) || value.name
}

type FunctionProps<TComponent extends Component<never>> =
  Parameters<TComponent> extends [] ? Record<string, never> : Parameters<TComponent>[0]

type PropsKeys<TProps> = TProps extends unknown ? keyof TProps : never

/** Extracts the declared props of a component or registered intrinsic element. */
type ElementProps<TType extends keyof JSX.IntrinsicElements | Component<never>> =
  TType extends keyof JSX.IntrinsicElements
    ? JSX.IntrinsicElements[TType]
    : TType extends Component<never>
      ? FunctionProps<TType>
      : never

interface Attributes {
  readonly children?: Node
}

/** A description of a native HTML, SVG, or custom element, before DOM creation. */
interface NativeElement {
  readonly kind: "native"
  readonly tag: string
  // set by `keyed`
  readonly key: undefined | Key
  readonly props: Props
  readonly children: ReadonlyArray<Node>
}

/** A description of a component invocation, before the component renders. */
interface ComponentElement {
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
  readonly render: () => Node
}

/** A JSX or createElement description of a native element or component invocation. */
type Element = ComponentElement | NativeElement

type ChildrenArguments<TChildren> =
  | [child: TChildren]
  | (TChildren extends ReadonlyArray<Node>
      ? TChildren & [first: Node, second: Node, ...rest: Array<Node>]
      : never)

type PropsArguments<TProps> =
  Record<never, never> extends TProps ? [props?: TProps | null] : [props: TProps]

type ComponentChildrenProps<TProps> = TProps extends unknown
  ? "children" extends keyof TProps
    ? Omit<TProps, "children"> & Partial<Pick<TProps, "children">>
    : never
  : never

type MatchingChildrenProps<TProps, TSupplied> = TProps extends unknown
  ? TSupplied extends ComponentChildrenProps<TProps>
    ? TProps
    : never
  : never

type ChildrenOf<TProps> = "children" extends keyof TProps ? TProps["children"] : never

// Children must satisfy every prop branch that the supplied props could select.
type ComponentChildrenArguments<TProps> = (
  TProps extends unknown
    ? (children: ChildrenArguments<ChildrenOf<TProps>>) => void
    : never
) extends (children: infer TArguments) => void
  ? TArguments
  : never

type NativeElementArguments<TProps> =
  Record<never, never> extends TProps
    ? [props?: TProps | null, ...children: Array<Node>]
    : [props: TProps, ...children: Array<Node>]

type ElementFactory = (
  type: string | Component<never>,
  props?: unknown,
  ...children: ReadonlyArray<Node>
) => Element

function isElement(value: unknown): value is Element {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value.kind === "native" || value.kind === "component")
  )
}

/**
 * Creates an element description from a native tag or a component function.
 * Component functions run when the renderer includes their node in the output.
 */
function h<TTag extends keyof JSX.IntrinsicElements>(
  tag: TTag,
  ...args: NativeElementArguments<NoInfer<JSX.IntrinsicElements[TTag]>>
): NativeElement
function h<TComponent extends Component<never>>(
  component: TComponent,
  ...args: NoInfer<PropsArguments<FunctionProps<TComponent>>>
): ComponentElement
function h<
  TComponent extends Component<never>,
  const TProps extends ComponentChildrenProps<FunctionProps<TComponent>>,
>(
  component: TComponent,
  props: TProps &
    Record<
      Exclude<keyof TProps, PropsKeys<MatchingChildrenProps<FunctionProps<TComponent>, TProps>>>,
      never
    >,
  ...children: NoInfer<
    ComponentChildrenArguments<MatchingChildrenProps<FunctionProps<TComponent>, TProps>>
  > &
    ReadonlyArray<Node>
): ComponentElement
function h<const TProps, TComponent extends ComponentRender<TProps>>(
  component: TComponent & ComponentRender<TProps>,
  props: Parameters<TComponent> extends []
    ? never
    : TProps & Record<Exclude<keyof TProps, PropsKeys<FunctionProps<TComponent>>>, never>,
): ComponentElement
function h<TProps>(
  type: string | Component<TProps>,
  props?: unknown,
  ...children: ReadonlyArray<Node>
): Element {
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: public factories check props; custom components may declare nonrenderable children such as render callbacks
  const { children: suppliedChildren, ...attributes } = (props ?? {}) as Props & Attributes
  const content =
    children.length === 0 ? suppliedChildren : children.length === 1 ? children[0] : children

  if (typeof type === "function") {
    const supplied = content === undefined ? attributes : { ...attributes, children: content }
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: public factories validate the component's props before creating its deferred render
    const values = supplied as TProps

    return { kind: "component", type, props: supplied, key: undefined, render: () => type(values) }
  }

  return {
    kind: "native",
    tag: type,
    key: undefined,
    props: attributes,
    children: content === undefined ? [] : isChildArray(content) ? content : [content],
  }
}

// biome-ignore lint/nursery/noUnsafeTypeAssertion: internal callers have already validated props; share h's implementation without its public overload restrictions
const createElementUnchecked = h as ElementFactory

function isChildArray(child: Node): child is ReadonlyArray<Node> {
  return Array.isArray(child)
}

/**
 * Groups children without adding an HTML element.
 */
const Fragment: Component<{ readonly children?: Node }> = ({ children }) => children

function div(
  props?: HTMLAttributes<HTMLDivElement>,
  children?: ReadonlyArray<Node>,
): NativeElement {
  return h("div", props, children)
}

function span(
  props?: HTMLAttributes<HTMLSpanElement>,
  children?: ReadonlyArray<Node>,
): NativeElement {
  return h("span", props, children)
}

function button(
  props?: HTMLAttributes<HTMLButtonElement>,
  children?: ReadonlyArray<Node>,
): NativeElement {
  return h("button", props, children)
}

export type {
  Attributes,
  Component,
  ComponentElement,
  ComponentRender,
  Element,
  ElementProps,
  Key,
  NativeElement,
  Node,
  Props,
}
export {
  Fragment,
  button,
  createElementUnchecked,
  div,
  getComponentName,
  h,
  isChildArray,
  isElement,
  span,
}
