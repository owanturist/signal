// Elements and components

export {
  type Component,
  type ComponentElement,
  type Element,
  type ElementProps,
  Fragment,
  type Key,
  type NativeElement,
  type Node,
  button,
  div,
  h,
  h as createElement,
  span,
} from "./node"

// DOM mounting

export type { Container } from "./dom"
export { mount } from "./mount"
export { Portal, type PortalProps } from "./portal"
export type { Root } from "./root"

// Hooks and keyed scopes

export { useEffect, useEvent, useMemo, useRef } from "./hooks"
export { keyed } from "./owner"
export { use } from "./use"

// Context providers

export { type Context, type OptionalContext, type RequiredContext, createContext } from "./context"

// Async components and boundaries

export {
  ErrorBoundary,
  type ErrorBoundaryFallbackProps,
  type ErrorBoundaryProps,
  SuspenseBoundary,
  SuspenseBoundary as Suspense,
  type SuspenseBoundaryProps,
  type SuspenseBoundaryProps as SuspenseProps,
} from "./boundaries"
export { lazy } from "./lazy"

// Component memoization

export { memo } from "./memo"

// Native props, styles, events, and refs

export type { AriaAttributes, AriaRole } from "./aria-attributes"
export type { CSSProperties } from "./css-properties"
export type {
  Bindable,
  HTMLAttributes,
  IntrinsicElements,
  NativeElementAttributes,
  SVGAttributes,
} from "./dom-attributes"
export type { DOMAttributes, DOMEvent, EventHandler } from "./dom-events"
export type { Ref, RefCallback } from "./dom-refs"

// Inspection and testing

export { act } from "./act"
export { rerender } from "./rerender"
export { type NativeElementSnapshot, type Snapshot, snapshot } from "./snapshot"
