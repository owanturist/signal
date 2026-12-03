import { ErrorBoundary, SuspenseBoundary } from "./boundaries"
import { isContext } from "./context"
import { EMPTY_PROVIDERS, ProviderState } from "./context-environment"
import type { DomScope } from "./dom"
import { Instance, type RenderContext } from "./instance"
import { untrackedMonitor } from "./monitor"
import { type ComponentElement, type Node, h, isChildArray } from "./node"
import { type Plan, Preparation } from "./preparation"
import { prepareBoundary } from "./prepare-boundary"
import { prepareFragment } from "./prepare-fragment"
import { prepareNativeElement } from "./prepare-native-element"
import { isReadableSignal } from "./readable-signal"
import type { Rendered } from "./rendered"
import type { Scheduler } from "./scheduler"
import { SignalChild } from "./signal-child"
import { Suspension } from "./use"

const ROOT_CONTEXT: RenderContext = {
  boundary: null,
  errorBoundary: null,
  suspenseBoundary: null,
  providers: EMPTY_PROVIDERS,
}

function readsProvider(rendered: Rendered, provider: ProviderState): boolean {
  if (rendered?.kind === "component") {
    return (
      rendered.instance.readsProvider(provider) || readsProvider(rendered.instance.output, provider)
    )
  }

  return (
    (rendered?.kind === "native" || rendered?.kind === "fragment") &&
    rendered.children.some((child) => readsProvider(child, provider))
  )
}

function hasSameRenderScope(
  instance: Instance,
  incoming: RenderContext,
  values: Preparation["values"],
): boolean {
  const previous = instance.context

  if (
    previous.boundary !== incoming.boundary ||
    previous.errorBoundary !== incoming.errorBoundary ||
    previous.suspenseBoundary !== incoming.suspenseBoundary ||
    previous.providers.size !== incoming.providers.size
  ) {
    return false
  }

  if (previous.providers === incoming.providers && values.size === 0) {
    return true
  }

  for (const [context, provider] of incoming.providers) {
    // Render consumers must see staged values before commit. Effect
    // subscriptions and other callbacks can read the published value.
    if (
      previous.providers.get(context) !== provider ||
      (values.has(provider) &&
        !Object.is(values.get(provider), provider.signal.read(untrackedMonitor).value) &&
        (instance.readsProvider(provider) || readsProvider(instance.output, provider)))
    ) {
      return false
    }
  }

  return true
}

function prepareComponent(
  scheduler: Scheduler,
  parent: Instance | null,
  previous: Rendered,
  next: ComponentElement,
  context: RenderContext,
  preparation: Preparation,
): Plan {
  const same =
    previous?.kind === "component" &&
    previous.instance.node.type === next.type &&
    previous.instance.node.key === next.key
  const instance = same ? previous.instance : new Instance(next, parent, scheduler, context)
  const needsRender =
    same && (instance === preparation.renderTarget || scheduler.hasPendingRender(instance))
  const boundary = next.type === SuspenseBoundary || next.type === ErrorBoundary

  if (
    same &&
    !needsRender &&
    !boundary &&
    preparation.canReuseComponents &&
    Reflect.ownKeys(next.props).length === 0 &&
    Reflect.ownKeys(instance.node.props).length === 0 &&
    hasSameRenderScope(instance, context, preparation.values)
  ) {
    return () => previous
  }

  const attempt = instance.begin(next, context)

  preparation.track(instance, attempt, !same)

  let descendants = context

  if (isContext(next.type)) {
    instance.provider ??= new ProviderState(next.props.value)
    preparation.provide(instance.provider, next.props.value)

    const providers = new Map(context.providers)
    providers.set(next.type, instance.provider)
    descendants = { ...context, providers }
  }

  const outputPlan = boundary
    ? prepareBoundary(scheduler, instance, attempt, context, preparation, needsRender)
    : prepare(
        scheduler,
        instance,
        instance.output,
        instance.evaluate(attempt, preparation.values),
        descendants,
        preparation,
      )

  const { commit } = preparation

  return (dom) => {
    if (!same) {
      preparation.commit.remove(previous)
    }

    const scope = instance.attach(dom, commit)

    const { output } = instance

    commit.record(() => {
      instance.output = output
    })
    instance.output = outputPlan(scope)

    if (scope !== null) {
      commit.place(scope, [instance.output])
    }

    commit.after(() => instance.commit(attempt))

    if (instance.provider !== undefined) {
      const { provider } = instance
      scheduler.scheduleContext(() => provider.signal.write({ value: next.props.value }))
    }

    return { kind: "component", instance }
  }
}

function prepare(
  scheduler: Scheduler,
  parent: Instance | null,
  previous: Rendered,
  next: Node,
  context: RenderContext,
  preparation: Preparation,
): Plan {
  if (next == null || typeof next === "boolean") {
    return () => {
      preparation.commit.remove(previous)

      return null
    }
  }

  if (typeof next === "string" || typeof next === "number") {
    return (scope) => {
      const same = previous?.kind === "text"

      if (!same) {
        preparation.commit.remove(previous)
      }

      const value = String(next)
      const dom = same ? previous.dom : (scope?.parent.ownerDocument.createTextNode(value) ?? null)

      if (dom !== null) {
        if (dom.data !== value) {
          const { data } = dom

          preparation.commit.record(() => {
            dom.data = data
          })
          dom.data = value
        }

        if (scope !== null) {
          preparation.commit.insert(scope, dom)
        }
      }

      return { kind: "text", value, dom }
    }
  }

  if (isChildArray(next)) {
    return prepareFragment(scheduler, parent, previous, next, context, preparation)
  }

  if (isReadableSignal(next)) {
    for (let ancestor = parent; ancestor !== null; ancestor = ancestor.parent) {
      const node = preparation.nodeFor(ancestor)

      if (node.type === SignalChild && node.props.source === next) {
        throw new Error("A signal child cannot contain itself.")
      }
    }

    return prepareComponent(
      scheduler,
      parent,
      previous,
      h(SignalChild, { source: next }),
      context,
      preparation,
    )
  }

  return next.kind === "native"
    ? prepareNativeElement(scheduler, parent, previous, next, context, preparation)
    : prepareComponent(scheduler, parent, previous, next, context, preparation)
}

/**
 * Evaluates the complete next tree before applying DOM or lifecycle changes.
 */
function reconcile(
  scheduler: Scheduler,
  parent: Instance | null,
  previous: Rendered,
  next: Node,
  dom: DomScope | null,
  context: RenderContext = ROOT_CONTEXT,
  renderTarget?: Instance,
): Rendered {
  const preparation = new Preparation(scheduler, renderTarget)
  const rollback = preparation.commit.checkpoint()

  let rendered: Rendered

  try {
    rendered = prepare(scheduler, parent, previous, next, context, preparation)(dom)
  } catch (error) {
    rollback()
    preparation.rollback()

    if (error instanceof Suspension) {
      throw new Error('A component suspended without a "SuspenseBoundary".', { cause: error })
    }

    throw error
  }

  preparation.commit.finish()
  preparation.subscribeRetainedContexts(scheduler)

  return rendered
}

function renderInstance(instance: Instance): void {
  reconcile(
    instance.scheduler,
    instance.parent,
    { kind: "component", instance },
    instance.node,
    instance.scope,
    instance.context,
    instance,
  )
}

export { prepare, reconcile, renderInstance }
