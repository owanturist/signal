// biome-ignore lint/style/noExcessiveLinesPerFile: Keep instance lifecycle and retry state together.
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import {
  type ContextReads,
  type ContextValues,
  type ProviderEnvironment,
  type ProviderState,
  runWithProviders,
  subscribeContexts,
} from "./context-environment"
import { type DomScope, insert, rangeScope, remove } from "./dom"
import type { EffectSlot } from "./effect-slot"
import { captureError } from "./error-handler"
import { duringRender } from "./execution"
import { runWithMonitor } from "./monitor"
import type { ComponentElement, Node } from "./node"
import { runAsOwner } from "./owner"
import type { RetryDependencies } from "./preparation"
import { renderInstance } from "./reconcile"
import { type Rendered, unmount } from "./rendered"
import type { Scheduler } from "./scheduler"

type Slot =
  | EffectSlot
  | {
      readonly kind: "ref"
      readonly value: unknown
    }

interface RenderContext {
  readonly boundary: Instance | null
  readonly errorBoundary: Instance | null
  readonly suspenseBoundary: Instance | null
  readonly providers: ProviderEnvironment
}

function invalidateSuspenseContent(context: RenderContext): void {
  for (
    let boundary = context.suspenseBoundary;
    boundary !== null;
    boundary = boundary.context.suspenseBoundary
  ) {
    boundary.boundary.retryVersion += 1
  }
}

interface Attempt {
  readonly node: ComponentElement
  readonly context: RenderContext
  readonly factory: MonitorFactory
  readonly disconnect: VoidFunction
  readonly slots: Map<string, Slot>
  readonly updates: Array<VoidFunction>
  readonly contextReads: ContextReads
  committed: boolean
}

interface BoundaryState extends RetryDependencies {
  content: Rendered
  fallback: Rendered
  showingFallback: boolean
  error: { readonly value: unknown } | undefined
  readonly reset: () => void
  retryVersion: number
  renderedVersion: number
  providers: RetryDependencies["providers"]
}

/**
 * A component's committed state. Hook changes and subscriptions are prepared
 * separately so a suspended attempt cannot replace an active lifecycle.
 */
class Instance {
  public readonly depth: number
  public anchor: Comment | null = null
  public output: Rendered = null
  public isMounted = true
  public provider: ProviderState | undefined
  private boundaryState: BoundaryState | undefined
  private readonly pendingCommits = new Set<VoidFunction>()
  private disconnect: VoidFunction = () => undefined
  private slots = new Map<string, Slot>()
  private attempt: Attempt | null = null
  private dom: DomScope | null = null

  public constructor(
    public node: ComponentElement,
    public readonly parent: Instance | null,
    public readonly scheduler: Scheduler,
    public context: RenderContext,
  ) {
    this.depth = parent === null ? 0 : parent.depth + 1
  }

  public requestRender = (): void => {
    if (this.isMounted) {
      invalidateSuspenseContent(this.context)
      this.scheduler.scheduleRender(this.context.boundary ?? this)
    }
  }

  public render = (): void => {
    renderInstance(this)
  }

  public requestRetry = (): void => {
    if (this.isMounted) {
      this.boundary.retryVersion += 1
      this.requestRender()
    }
  }

  public retrySuspendedContent(): void {
    if (this.isMounted) {
      this.requestRetry()
      return
    }

    // An enclosing suspense boundary may still be waiting on this abandoned attempt.
    for (
      let boundary = this.context.suspenseBoundary;
      boundary !== null;
      boundary = boundary.context.suspenseBoundary
    ) {
      if (boundary.isMounted && boundary.boundary.showingFallback) {
        boundary.requestRetry()
        return
      }
    }
  }

  public begin(node: ComponentElement, context: RenderContext): Attempt {
    const factory = new MonitorFactory()
    const target = context.boundary ?? this
    const attempt: Attempt = {
      node,
      context,
      factory,
      disconnect: factory.connect(() => {
        if (attempt.committed) {
          this.requestRender()
        } else {
          invalidateSuspenseContent(context)
          const boundary = context.errorBoundary

          if (boundary?.isMounted) {
            boundary.requestRetry()
          } else {
            target.requestRetry()
          }
        }
      }),
      slots: new Map(),
      updates: [],
      contextReads: new Map(),
      committed: false,
    }

    this.scheduler.unscheduleRender(this)

    return attempt
  }

  public evaluate(attempt: Attempt, values: ContextValues): Node {
    this.attempt = attempt

    try {
      return runWithProviders(
        attempt.context.providers,
        () =>
          duringRender(() =>
            runWithMonitor(attempt.factory.create(), () =>
              runAsOwner({ instance: this, scope: [] }, attempt.node.render),
            ),
          ),
        values,
        attempt.contextReads,
      )
    } finally {
      this.attempt = null
    }
  }

  public attach(dom: DomScope | null): DomScope | null {
    this.dom = dom

    if (dom === null) {
      return null
    }

    this.anchor ??= dom.parent.ownerDocument.createComment("")
    insert(dom, this.anchor)

    return rangeScope(this.anchor, dom)
  }

  public get scope(): DomScope | null {
    return this.dom === null || this.anchor === null ? null : rangeScope(this.anchor, this.dom)
  }

  public get boundary(): BoundaryState {
    this.boundaryState ??= {
      content: null,
      fallback: null,
      showingFallback: false,
      error: undefined,
      reset: () => {
        if (this.boundary.error !== undefined) {
          this.requestRetry()
        }
      },
      retryVersion: 0,
      renderedVersion: 0,
      subscriptions: new Set(),
      settlements: new Set(),
      providers: new Map(),
    }

    return this.boundaryState
  }

  public commit(attempt: Attempt): void {
    this.node = attempt.node
    this.context = attempt.context
    this.pendingCommits.add(attempt.disconnect)
    // Retire the previous render before provider signals publish. Context reads
    // from this successful attempt subscribe afterward, avoiding a duplicate render.
    this.disconnect()
    this.disconnect = attempt.disconnect
    this.scheduler.scheduleSubscription(() => {
      if (this.isMounted) {
        subscribeContexts(attempt.contextReads)
        attempt.committed = true
      }
    })

    this.scheduler.scheduleCommit(() => {
      this.pendingCommits.delete(attempt.disconnect)

      if (!this.isMounted) {
        return
      }

      for (const update of attempt.updates) {
        update()
      }

      const previous = this.slots

      this.slots = attempt.slots

      for (const [identity, slot] of previous) {
        if (!attempt.slots.has(identity) && slot.kind === "effect") {
          slot.dispose()
        }
      }

      for (const slot of attempt.slots.values()) {
        if (!this.isMounted) {
          return
        }

        if (slot.kind === "effect") {
          slot.commit()
        }
      }
    })
  }

  public claim(identity: string): Slot | undefined {
    const { attempt } = this

    if (attempt === null) {
      throw new Error("Hooks can only be called while a component renders.")
    }

    if (attempt.slots.has(identity)) {
      throw new Error(
        `Duplicate hook identity ${identity}. Wrap repeated calls in "keyed" with a distinct key for each call.`,
      )
    }

    const slot = this.slots.get(identity)

    // Reserve even a new identity before evaluating its initializer.
    attempt.slots.set(identity, slot ?? { kind: "ref", value: undefined })

    return slot
  }

  public store(identity: string, slot: Slot): void {
    this.attempt?.slots.set(identity, slot)
  }

  public updateEffect(
    slot: EffectSlot,
    listener: EffectSlot["listener"],
    dependencies: EffectSlot["dependencies"],
  ): void {
    this.attempt?.updates.push(() => {
      slot.listener = listener
      slot.dependencies = dependencies
    })
  }

  public captureError = (error: unknown): boolean => captureError(this.context.errorBoundary, error)

  public clearSubscriptions(): void {
    if (this.boundaryState !== undefined) {
      for (const disconnect of this.boundaryState.subscriptions) {
        disconnect()
      }

      this.boundaryState.subscriptions.clear()

      for (const disconnect of this.boundaryState.settlements) {
        disconnect()
      }

      this.boundaryState.settlements.clear()
    }
  }

  public transferSubscriptionsTo(retained: RetryDependencies, discard: boolean): void {
    if (this.boundaryState !== undefined) {
      for (const disconnect of this.boundaryState.subscriptions) {
        retained.subscriptions.add(disconnect)
      }

      this.boundaryState.subscriptions.clear()

      for (const disconnect of this.boundaryState.settlements) {
        if (discard) {
          disconnect()
        } else {
          retained.settlements.add(disconnect)
        }
      }

      this.boundaryState.settlements.clear()
    }
  }

  public unmount(): void {
    if (!this.isMounted) {
      return
    }

    this.isMounted = false
    this.scheduler.unscheduleRender(this)
    this.disconnect()

    for (const disconnect of this.pendingCommits) {
      disconnect()
    }

    this.pendingCommits.clear()
    this.clearSubscriptions()
    unmount(this.output)

    if (this.boundaryState?.showingFallback) {
      unmount(this.boundaryState.content)
    }

    for (const slot of this.slots.values()) {
      if (slot.kind === "effect") {
        slot.dispose()
      }
    }

    this.slots.clear()
    remove(this.anchor)
  }
}

export type { Attempt, RenderContext, Slot }
export { Instance }
