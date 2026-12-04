import { runWithMonitor } from "./monitor"
import {
  type Component,
  type Element,
  type ElementProps,
  createElementUnchecked,
  getComponentName,
  isElement,
} from "./node"
import { runAsOwner } from "./owner"
import { use } from "./use"

type ExportName<TModule, TExport> = {
  [TName in keyof TModule]-?: TModule[TName] extends TExport ? TName : never
}[keyof TModule] &
  string

type LazyProps<TExport> = [Extract<TExport, Component<never>>] extends [never]
  ? Record<string, never>
  : ElementProps<Extract<TExport, Component<never>>>

function isStaticElement(value: unknown): value is Element {
  // Loader results may be untyped. Check the fields the renderer needs.
  if (!isElement(value) || typeof value.props !== "object" || value.props === null) {
    return false
  }

  if (value.kind === "native") {
    return typeof value.tag === "string" && Array.isArray(value.children)
  }

  return (
    typeof value.render === "function" &&
    ((typeof value.type === "object" && value.type !== null) || typeof value.type === "function")
  )
}

/**
 * Defines a component loaded on its first render. Selects the module's default
 * export unless an export name is supplied. Component exports receive props and
 * children. Static JSX exports accept no props.
 *
 * Define the lazy component once, outside rendering. Its promise is shared
 * across all instances and retained after unmount. Pending loads suspend the
 * nearest SuspenseBoundary; failures reach the nearest ErrorBoundary.
 * The shared loader runs untracked without a component owner. A synchronous throw
 * can be retried; a returned promise, including its rejection, stays cached.
 * The wrapper starts with Lazy or lazy(ExportName). When a named component
 * loads, the wrapper uses lazy(Name) unless its displayName was set explicitly.
 */
function lazy<TComponent extends Component<never> = Component>(
  load: () => PromiseLike<{ readonly default: TComponent }>,
): Component<ElementProps<TComponent>>
function lazy<TProps>(
  load: () => PromiseLike<{ readonly default: Component<TProps> }>,
): Component<TProps>
function lazy(load: () => PromiseLike<{ readonly default: Element }>): Component
function lazy<
  TModule,
  TName extends ExportName<TModule, Component<never>> | ExportName<TModule, Element>,
>(load: () => PromiseLike<TModule>, exportName: TName): Component<LazyProps<TModule[TName]>>
function lazy<TName extends string, TProps>(
  load: () => PromiseLike<Readonly<Record<TName, Component<TProps> | Element>>>,
  exportName?: TName,
): Component<TProps> {
  let promise: ReturnType<typeof load> | undefined

  // biome-ignore lint/nursery/noUnsafeTypeAssertion: the overload without a name requires a default export; the named overload requires the selected export
  const name = (exportName ?? "default") as TName
  let displayName: string | undefined = name === "default" ? "Lazy" : `lazy(${name})`
  let nameOnLoad = true

  const wrapped: Component<TProps> = (props) => {
    promise ??= runAsOwner("lazy-loader", () => runWithMonitor(null, load))

    if (promise == null || typeof promise.then !== "function") {
      throw new TypeError('The "lazy" loader must return a promise.')
    }

    const module = use(promise)
    const selected = module?.[name]

    if (typeof selected === "function") {
      if (nameOnLoad) {
        const componentName = getComponentName(selected)
        if (componentName) {
          displayName = `lazy(${componentName})`
        }
        nameOnLoad = false
      }

      return createElementUnchecked(selected, props)
    }

    if (isStaticElement(selected)) {
      return selected
    }

    throw new TypeError(`The "lazy" export "${name}" must be a component function or JSX element.`)
  }

  Object.defineProperty(wrapped, "displayName", {
    configurable: true,
    enumerable: true,
    get: () => displayName,
    set: (value: string | undefined) => {
      displayName = value
      nameOnLoad = false
    },
  })

  return wrapped
}

export { lazy }
