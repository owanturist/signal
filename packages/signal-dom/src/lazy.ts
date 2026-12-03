import { runWithMonitor } from "./monitor"
import { type Component, type ElementProps, createElementUnchecked } from "./node"
import { runAsOwner } from "./owner"
import { use } from "./use"

type ComponentExport<TModule> = {
  [TName in keyof TModule]-?: TModule[TName] extends Component<never> ? TName : never
}[keyof TModule] &
  string

/**
 * Defines a component loaded on its first render. Selects the module's default
 * export unless an export name is supplied; props and children are forwarded.
 *
 * Define the lazy component once, outside rendering. Its promise is shared
 * across all instances and retained after unmount. Pending loads suspend the
 * nearest SuspenseBoundary; failures reach the nearest ErrorBoundary.
 * The shared loader runs untracked without a component owner. A synchronous throw
 * can be retried; a returned promise, including its rejection, stays cached.
 */
function lazy<TComponent extends Component<never> = Component>(
  load: () => PromiseLike<{ readonly default: TComponent }>,
): Component<ElementProps<TComponent>>
function lazy<TProps>(
  load: () => PromiseLike<{ readonly default: Component<TProps> }>,
): Component<TProps>
function lazy<TModule, TName extends ComponentExport<TModule>>(
  load: () => PromiseLike<TModule>,
  exportName: TName,
): Component<ElementProps<Extract<TModule[TName], Component<never>>>>
function lazy<TName extends string, TProps>(
  load: () => PromiseLike<Readonly<Record<TName, Component<TProps>>>>,
  exportName?: TName,
): Component<TProps> {
  let promise: ReturnType<typeof load> | undefined

  // biome-ignore lint/nursery/noUnsafeTypeAssertion: the overload without a name requires a default export; the named overload requires the selected export
  const name = (exportName ?? "default") as TName

  return (props) => {
    promise ??= runAsOwner("lazy-loader", () => runWithMonitor(null, load))

    if (promise == null || typeof promise.then !== "function") {
      throw new TypeError('The "lazy" loader must return a promise.')
    }

    const module = use(promise)
    const component = module?.[name]

    if (typeof component !== "function") {
      throw new TypeError(`The "lazy" export "${name}" must be a component function.`)
    }

    return createElementUnchecked(component, props)
  }
}

export { lazy }
