import type { Component, Node } from "./node"

const CONTEXT = Symbol("Context")
declare const CONTEXT_VALUE: unique symbol

interface ContextProps<TValue> {
  readonly value: TValue
  readonly children?: Node
}

/** A context that requires a matching provider above its consumer. */
type RequiredContext<TValue> = Component<ContextProps<TValue>> & {
  // The type-only marker preserves the read type. Required contexts store empty metadata.
  readonly [CONTEXT]: { readonly [CONTEXT_VALUE]?: TValue }
}

/** A context that returns its fallback when no matching provider exists. */
type OptionalContext<TValue> = Component<ContextProps<TValue>> & {
  readonly [CONTEXT]: { readonly fallback: TValue }
}

/** A typed provider and a value source for use(Context). */
type Context<TValue> = OptionalContext<TValue> | RequiredContext<TValue>

/**
 * Defines a context and its JSX provider. Define it once, outside rendering.
 * With no argument, use(Context) throws when its provider is absent. An explicit
 * fallback, including undefined, makes the context optional.
 *
 * Render <Context value={value}> to supply descendants. Nested providers shadow
 * outer ones. Values are preserved exactly: signals, promises, and functions
 * are returned unchanged. An object or component with .Provider = Context
 * lets use read the same context through that reference.
 */
function createContext<TValue>(): RequiredContext<TValue>
function createContext<TValue>(fallback: TValue): OptionalContext<TValue>
function createContext<TValue>(fallback: undefined): OptionalContext<TValue | undefined>
function createContext<TValue>(
  ...initial: [] | [TValue | undefined]
): OptionalContext<TValue | undefined> | RequiredContext<TValue> {
  const provider: Component<ContextProps<TValue | undefined>> = ({ children }) => children

  if (initial.length === 0) {
    return Object.assign(provider, { [CONTEXT]: {} })
  }

  return Object.assign(provider, { [CONTEXT]: { fallback: initial[0] } })
}

function isContext(value: object): value is Context<never> {
  return CONTEXT in value
}

function getContext(value: object): Context<never> | undefined {
  if (isContext(value)) {
    return value
  }

  const provider = "Provider" in value ? value.Provider : undefined

  return typeof provider === "function" && isContext(provider) ? provider : undefined
}

function readContextFallback(context: Context<never>, source: object): unknown {
  const metadata = context[CONTEXT]

  if (!("fallback" in metadata)) {
    const displayName =
      typeof source === "function" &&
      "displayName" in source &&
      typeof source.displayName === "string"
        ? source.displayName
        : context.displayName

    throw new Error(
      displayName === undefined
        ? "A required context has no matching provider."
        : `Required context ${JSON.stringify(displayName)} has no matching provider.`,
    )
  }

  return metadata.fallback
}

export type { Context, OptionalContext, RequiredContext }
export { createContext, getContext, isContext, readContextFallback }
