import {
  type ErrorBoundaryFallbackProps,
  type ErrorBoundaryProps,
  SuspenseBoundary,
} from "./boundaries"
import { type DomScope, placeChildren } from "./dom"
import type { Attempt, Instance, RenderContext } from "./instance"
import { type ComponentElement, type Node, h } from "./node"
import type { Plan, Preparation, RetryDependencies } from "./preparation"
import { prepare } from "./reconcile"
import { type Rendered, unmount } from "./rendered"
import { sameChild } from "./same-child"
import type { Scheduler } from "./scheduler"
import { Suspension } from "./use"

const RenderErrorFallback = ({
  render,
  props,
}: {
  readonly render: (props: ErrorBoundaryFallbackProps) => Node
  readonly props: ErrorBoundaryFallbackProps
}): Node => render(props)

function fallbackChild(
  node: ComponentElement,
  failure: { readonly value: unknown } | undefined,
  reset: () => void,
): Node {
  if (failure === undefined) {
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: A suspense fallback is a Node.
    return node.props.fallback as Node
  }

  // biome-ignore lint/nursery/noUnsafeTypeAssertion: ErrorBoundary's props validate its fallback.
  const fallback = node.props.fallback as ErrorBoundaryProps["fallback"]

  return typeof fallback === "function"
    ? h(RenderErrorFallback, { render: fallback, props: { error: failure.value, reset } })
    : fallback
}

function hide(rendered: Rendered, scope: DomScope | null): void {
  if (scope !== null) {
    const storage = scope.parent.ownerDocument.createDocumentFragment()

    placeChildren(storage, [rendered])
  }
}

function prepareBoundary(
  scheduler: Scheduler,
  instance: Instance,
  attempt: Attempt,
  context: RenderContext,
  preparation: Preparation,
): Plan {
  const { node: next } = attempt
  const state = instance.boundary
  const suspense = next.type === SuspenseBoundary
  const childContext: RenderContext = {
    ...context,
    boundary: context.boundary ?? instance,
    errorBoundary: suspense ? context.errorBoundary : instance,
    suspenseBoundary: suspense ? instance : context.suspenseBoundary,
  }
  const { checkpoint } = preparation
  const { retryVersion } = state
  const canSkipContent = suspense ? state.showingFallback : state.error !== undefined
  const retry =
    !canSkipContent ||
    retryVersion !== state.renderedVersion ||
    (suspense && preparation.hasChangedProviders(state.providers)) ||
    !sameChild(instance.node.props.children, next.props.children)
  const dependencies: RetryDependencies = {
    subscriptions: new Set(),
    settlements: new Set(),
    providers: retry ? new Map() : state.providers,
  }
  let failure = retry ? undefined : state.error
  let contentPlan: Plan | undefined
  let pending: Suspension | undefined

  if (retry) {
    try {
      contentPlan = prepare(
        scheduler,
        instance,
        state.content,
        next.render(),
        childContext,
        preparation,
      )
    } catch (error) {
      if (error instanceof Suspension) {
        if (!suspense) {
          throw error
        }

        pending = error
        preparation.rollback(checkpoint, dependencies)
      } else {
        if (suspense) {
          throw error
        }

        failure = { value: error }
        preparation.rollback(checkpoint, dependencies, true)
      }
    }
  }

  if (pending !== undefined) {
    for (const record of pending.promises) {
      if (record.state.status === "pending") {
        const { listeners } = record.state
        const onSettled = () => instance.retrySuspendedContent()

        listeners.add(onSettled)
        dependencies.settlements.add(() => listeners.delete(onSettled))
      }
    }
  }

  preparation.retain(dependencies)

  const showingFallback = contentPlan === undefined
  const fallbackPlan = showingFallback
    ? prepare(
        scheduler,
        instance,
        state.fallback,
        fallbackChild(next, failure, state.reset),
        {
          ...context,
          boundary: context.boundary ?? instance,
          errorBoundary: context.errorBoundary,
        },
        preparation,
      )
    : undefined

  return (scope) => {
    if (retry) {
      instance.clearSubscriptions()

      for (const disconnect of dependencies.subscriptions) {
        state.subscriptions.add(disconnect)
      }

      for (const disconnect of dependencies.settlements) {
        state.settlements.add(disconnect)
      }

      state.renderedVersion = retryVersion
      state.providers = dependencies.providers
    }

    state.error = failure

    if (fallbackPlan !== undefined) {
      if (!state.showingFallback) {
        if (suspense) {
          hide(state.content, scope)
        } else {
          unmount(state.content)
          state.content = null
        }
      }

      state.showingFallback = true
      state.fallback = fallbackPlan(scope)

      return state.fallback
    }

    if (contentPlan !== undefined) {
      const rollbackCommit = scheduler.checkpoint()

      try {
        const content = contentPlan(scope)

        unmount(state.fallback)
        state.fallback = null
        state.content = content
        state.showingFallback = false

        return content
      } catch (error) {
        if (suspense || error instanceof Suspension) {
          throw error
        }

        rollbackCommit()
        preparation.rollback(checkpoint, state, true)
        unmount(state.content)
        state.content = null
        state.error = { value: error }
        state.showingFallback = true
        state.fallback = prepare(
          scheduler,
          instance,
          state.fallback,
          fallbackChild(next, state.error, state.reset),
          {
            ...context,
            boundary: context.boundary ?? instance,
            errorBoundary: context.errorBoundary,
          },
          preparation,
        )(scope)

        return state.fallback
      }
    }

    return null
  }
}

export { prepareBoundary }
