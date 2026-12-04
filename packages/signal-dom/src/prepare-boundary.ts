import {
  type ErrorBoundaryFallbackProps,
  type ErrorBoundaryProps,
  SuspenseBoundary,
} from "./boundaries"
import type { Attempt, Instance, RenderContext } from "./instance"
import { getMemo } from "./memo"
import { type ComponentElement, type Node, h } from "./node"
import type { Plan, Preparation, RetryDependencies } from "./preparation"
import { hidePortals } from "./prepare-portal"
import { prepare } from "./reconcile"
import type { Rendered } from "./rendered"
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

function prepareBoundaryOutput(
  scheduler: Scheduler,
  instance: Instance,
  attempt: Attempt,
  context: RenderContext,
  preparation: Preparation,
): Plan {
  const { node: next } = attempt
  const state = instance.boundary
  const suspense = (getMemo(next.type)?.type ?? next.type) === SuspenseBoundary
  const fallbackContext: RenderContext = { ...context, boundary: context.boundary ?? instance }
  const childContext: RenderContext = {
    ...fallbackContext,
    errorBoundary: suspense ? context.errorBoundary : instance,
    suspenseBoundary: suspense ? instance : context.suspenseBoundary,
  }
  const { commit } = preparation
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
    discarded: new Set(),
  }
  const content = preparation.branch()
  // A retry can revisit content that was retained when Suspense hid it.
  const runContent =
    suspense && state.showingFallback && state.content !== null
      ? <TResult>(execute: () => TResult) =>
          content.run(() => preparation.withoutComponentReuse(execute, true))
      : content.run
  preparation.retain(dependencies)

  function saveRetryState(): void {
    if (retry) {
      instance.clearSubscriptions()

      for (const discarded of dependencies.discarded) {
        discarded.transferFailedSubscriptionsTo(dependencies.subscriptions)
      }

      for (const disconnect of dependencies.subscriptions) {
        state.subscriptions.add(disconnect)
      }

      for (const disconnect of dependencies.settlements) {
        state.settlements.add(disconnect)
      }

      state.renderedVersion = retryVersion
      state.providers = dependencies.providers
    }
  }

  function prepareFallback(failure: typeof state.error): Plan {
    const plan = prepare(
      scheduler,
      instance,
      state.fallback,
      fallbackChild(next, failure, state.reset),
      fallbackContext,
      preparation,
    )

    return (scope) => {
      if (!state.showingFallback) {
        if (!suspense) {
          commit.remove(state.content)
        } else if (scope !== null) {
          const storage = scope.parent.ownerDocument.createDocumentFragment()
          commit.place({ parent: storage, before: null }, [state.content])
          hidePortals(state.content, commit)
        }
      }

      const fallback = plan(scope)

      commit.after(() => {
        saveRetryState()
        state.error = failure
        state.showingFallback = true
        state.fallback = fallback

        if (!suspense) {
          state.content = null
        }
      })

      return fallback
    }
  }

  function recover(error: unknown): Plan {
    const pending = error instanceof Suspension

    if (suspense !== pending) {
      throw error
    }

    content.rollback(dependencies, !pending)

    if (pending) {
      for (const record of error.promises) {
        if (record.state.status === "pending") {
          const { listeners } = record.state
          const onSettled = () => instance.retrySuspendedContent()

          listeners.add(onSettled)
          dependencies.settlements.add(() => listeners.delete(onSettled))
        }
      }
    }

    return prepareFallback(pending ? undefined : { value: error })
  }

  if (!retry) {
    return prepareFallback(state.error)
  }

  let current: Plan

  try {
    current = runContent(() =>
      prepare(scheduler, instance, state.content, next.render(), childContext, preparation),
    )
  } catch (error) {
    return recover(error)
  }

  return (scope) => {
    const rollback = commit.checkpoint()
    let rendered: Rendered

    try {
      rendered = runContent(() => current(scope))
    } catch (error) {
      rollback()
      return recover(error)(scope)
    }

    commit.remove(state.fallback)
    commit.after(() => {
      saveRetryState()
      state.error = undefined
      state.content = rendered
      state.fallback = null
      state.showingFallback = false
    })

    return rendered
  }
}

function prepareBoundary(
  scheduler: Scheduler,
  instance: Instance,
  attempt: Attempt,
  context: RenderContext,
  preparation: Preparation,
  needsRender: boolean,
): Plan {
  // Descendant updates schedule the enclosing boundary.
  if (needsRender) {
    const plan = preparation.withoutComponentReuse(() =>
      prepareBoundaryOutput(scheduler, instance, attempt, context, preparation),
    )
    return (scope) => preparation.withoutComponentReuse(() => plan(scope))
  }

  return prepareBoundaryOutput(scheduler, instance, attempt, context, preparation)
}

export { prepareBoundary }
