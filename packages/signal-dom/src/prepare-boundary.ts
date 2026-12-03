import {
  type ErrorBoundaryFallbackProps,
  type ErrorBoundaryProps,
  SuspenseBoundary,
} from "./boundaries"
import { type DomScope, placeChildren } from "./dom"
import type { Attempt, Instance, RenderContext } from "./instance"
import { type ComponentElement, type Node, h } from "./node"
import type { Plan, Preparation } from "./preparation"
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
  }
  const { checkpoint } = preparation
  const subscriptions = new Set<VoidFunction>()
  const { retryVersion } = state
  const retry =
    state.error === undefined ||
    retryVersion !== state.renderedVersion ||
    !sameChild(instance.node.props.children, next.props.children)
  let failure = retry ? undefined : state.error
  let contentPlan: Plan | undefined
  let pending: Suspension | undefined

  if (failure === undefined) {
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
        preparation.rollback(checkpoint, subscriptions)
      } else {
        if (suspense) {
          throw error
        }

        failure = { value: error }
        preparation.rollback(checkpoint, subscriptions, true)
      }
    }
  }

  if (pending !== undefined) {
    for (const record of pending.promises) {
      if (record.state.status === "pending") {
        const { listeners } = record.state
        const onSettled = () => instance.requestRender()

        listeners.add(onSettled)
        subscriptions.add(() => listeners.delete(onSettled))
      }
    }
  }

  preparation.retain(subscriptions)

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

      for (const disconnect of subscriptions) {
        state.subscriptions.add(disconnect)
      }

      state.renderedVersion = retryVersion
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
        preparation.rollback(checkpoint, state.subscriptions, true)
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
