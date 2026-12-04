import { duringRender } from "./execution"
import { runWithMonitor } from "./monitor"
import type { Component, ComponentRender, Props } from "./node"
import { runAsOwner } from "./owner"

interface Memo {
  readonly type: object
  readonly equal: (previous: Props, next: Props) => boolean
}

const memos = new WeakMap<object, Memo>()

function getMemo(component: object): Memo | undefined {
  return memos.get(component)
}

function shallowEqualProps(previous: Props, next: Props): boolean {
  const keys = Reflect.ownKeys(previous)

  return (
    keys.length === Reflect.ownKeys(next).length &&
    keys.every(
      (key) =>
        Object.hasOwn(next, key) && Object.is(Reflect.get(previous, key), Reflect.get(next, key)),
    )
  )
}

type PropsComparator<TProps> = (
  previous: Readonly<NoInfer<TProps>>,
  next: Readonly<NoInfer<TProps>>,
) => boolean

type AllowedComponentStatics<TComponent> =
  | "Provider"
  | (string extends TComponent[Extract<"displayName", keyof TComponent>] ? "displayName" : never)

/**
 * Defines a component that can reuse its last committed output on a parent render.
 * Props, including children, are compared shallowly with Object.is by default.
 * A custom comparator receives the last rendered props and the next props.
 * It must be pure and synchronous, and cannot call hooks or use.
 * Define the wrapper outside rendering. Independent updates can still render it.
 * The wrapper's writable display name defaults to its compiler-generated
 * variable name or Memo.
 * The wrapper retains the component's Provider association for use.
 */
function memo<TComponent extends ComponentRender<never>>(
  component: TComponent &
    Record<Exclude<keyof TComponent, AllowedComponentStatics<TComponent>>, never>,
  arePropsEqual?: PropsComparator<Parameters<TComponent>[0]>,
): TComponent & Pick<Component, "displayName">
function memo<TProps, TProvider>(
  component: ComponentRender<TProps> & Record<"Provider", TProvider>,
  arePropsEqual?: PropsComparator<TProps>,
): Component<TProps> & Record<"Provider", TProvider>
// Keep prop inference for inputs with additional static fields, which memo does not copy.
function memo<TProps = Record<string, never>>(
  component: ComponentRender<TProps>,
  arePropsEqual?: PropsComparator<TProps>,
): ComponentRender<TProps>
function memo<TProps>(
  component: ComponentRender<TProps>,
  arePropsEqual?: PropsComparator<TProps>,
): Component<TProps> {
  return createMemo(undefined, component, arePropsEqual)
}

function createMemo<TComponent extends ComponentRender<never>>(
  fallbackName: string | undefined,
  component: TComponent &
    Record<Exclude<keyof TComponent, AllowedComponentStatics<TComponent>>, never>,
  arePropsEqual?: PropsComparator<Parameters<TComponent>[0]>,
): TComponent & Pick<Component, "displayName">
function createMemo<TProps, TProvider>(
  fallbackName: string | undefined,
  component: ComponentRender<TProps> & Record<"Provider", TProvider>,
  arePropsEqual?: PropsComparator<TProps>,
): Component<TProps> & Record<"Provider", TProvider>
function createMemo<TProps = Record<string, never>>(
  fallbackName: string | undefined,
  component: ComponentRender<TProps>,
  arePropsEqual?: PropsComparator<TProps>,
): ComponentRender<TProps>
function createMemo<TProps>(
  fallbackName: string | undefined,
  component: ComponentRender<TProps>,
  arePropsEqual?: PropsComparator<TProps>,
): Component<TProps> {
  const wrapped: Component<TProps> = (props) => component(props)
  wrapped.displayName = fallbackName ?? "Memo"
  if ("Provider" in component) {
    // biome-ignore lint/style/useNamingConvention: Provider is the public context association
    Object.assign(wrapped, { Provider: component.Provider })
  }

  const inner = getMemo(component)
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: only renderer props for this wrapper reach its typed comparator
  const compare = arePropsEqual as Memo["equal"] | undefined
  const equal =
    compare === undefined
      ? shallowEqualProps
      : (previous: Props, next: Props) =>
          duringRender(() =>
            runAsOwner("memo-comparator", () =>
              runWithMonitor(null, () => compare(previous, next) === true),
            ),
          )

  memos.set(wrapped, {
    type: inner?.type ?? component,
    equal:
      inner === undefined
        ? equal
        : (previous, next) => equal(previous, next) || inner.equal(previous, next),
  })

  return wrapped
}

export { createMemo, getMemo, memo, shallowEqualProps }
