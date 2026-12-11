// biome-ignore lint/style/noExcessiveLinesPerFile: Keep instance lifecycle and retry state together.
import type { Monitor } from "@owanturist/signal"
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import type { Commit } from "./commit"
import {
  type ContextReads,
  type ContextValues,
  type ProviderEnvironment,
  type ProviderState,
  providerValue,
  runWithProviders,
  subscribeContexts,
} from "./context-environment"
import { type DomScope, rangeScope, remove } from "./dom"
import type { EffectSlot } from "./effect-slot"
import { captureError } from "./error-handler"
import type { EventSlot } from "./event-slot"
import { duringRender } from "./execution"
import { runWithMonitor } from "./monitor"
import type { ComponentElement, Node, Props } from "./node"
import { runAsOwner } from "./owner"
import type { RetryDependencies } from "./preparation"
import { renderInstance } from "./reconcile"
import { type Cleanup, type Rendered, disposeRendered, unmount } from "./rendered"
import type { RenderPath, Scheduler } from "./scheduler"

interface MemoSlot {
  readonly kind: "memo"
  readonly value: unknown
  readonly dependencies: ReadonlyArray<unknown>
  readonly contexts: ReadonlyMap<ProviderState, unknown> | undefined
  readonly disconnect: VoidFunction
  readonly invalidated: () => boolean
  readonly activate: VoidFunction
  readonly retain: (invalidate: VoidFunction) => VoidFunction
}

type Slot = EffectSlot | EventSlot | MemoSlot | { readonly kind: "ref"; readonly value: unknown }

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
  readonly cachedContexts: Map<ProviderState, unknown>
  readonly cachedMemos: Set<VoidFunction>
  readonly pendingMemos: Map<
    string,
    { readonly disconnect: VoidFunction; readonly monitor: Monitor }
  >
  readonly invalidate: VoidFunction
  committed: boolean
}

interface BoundaryState extends Omit<RetryDependencies, "discarded"> {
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
  public memoOutput: Node = undefined
  public memoProps: Props | undefined
  public isMounted = true
  public provider: ProviderState | undefined
  private boundaryState: BoundaryState | undefined
  private readonly pendingCommits = new Set<VoidFunction>()
  private committedRender: Attempt | undefined
  private slots = new Map<string, Slot>()
  private publishedEventSlots: ReadonlyMap<string, Slot> | undefined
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
      const target = this.context.boundary ?? this

      for (
        let component: Instance | null = this;
        component !== target && component !== null;
        component = component.parent
      ) {
        this.scheduler.markRenderPath(target, component, component === this ? "source" : "ancestor")
      }

      invalidateSuspenseContent(this.context)
      this.scheduler.scheduleRender(target)
    }
  }

  private readonly requestMemoRender = (): void => {
    // A hidden tree's latest attempt owns retry subscriptions, including reused memos.
    for (
      let boundary = this.context.suspenseBoundary;
      boundary !== null;
      boundary = boundary.context.suspenseBoundary
    ) {
      if (boundary.boundary.showingFallback) {
        return
      }
    }

    this.requestRender()
  }

  public render = (path: RenderPath | undefined): void => {
    renderInstance(this, path)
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
    const cachedMemos = new Set<VoidFunction>()
    const invalidate = () => {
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
    }
    const disconnectRender = factory.connect(invalidate)
    const attempt: Attempt = {
      node,
      context,
      factory,
      disconnect: () => {
        disconnectRender()
        for (const { disconnect } of attempt.pendingMemos.values()) {
          disconnect()
        }
        attempt.pendingMemos.clear()
        for (const release of cachedMemos) {
          release()
        }
        cachedMemos.clear()
      },
      invalidate,
      pendingMemos: new Map(),
      cachedMemos,
      slots: new Map(),
      updates: [],
      contextReads: new Map(),
      cachedContexts: new Map(),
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

  public attach(dom: DomScope | null, commit: Commit): DomScope | null {
    if (dom === null) {
      return null
    }

    const previousDom = this.dom
    const previousAnchor = this.anchor

    commit.record(() => {
      this.dom = previousDom
      this.anchor = previousAnchor
    })
    this.dom = dom
    this.anchor ??= dom.parent.ownerDocument.createComment("")
    commit.insert(dom, this.anchor)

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
    this.committedRender?.disconnect()
    this.committedRender = attempt
    for (const release of attempt.cachedMemos) {
      release()
    }
    attempt.cachedMemos.clear()
    for (const [identity, slot] of this.slots) {
      if (slot.kind === "memo" && attempt.slots.get(identity) !== slot) {
        slot.disconnect()
      }
    }
    // Keep successful memo disposers until slots publish, in case a ref unmounts.
    for (const [identity, { disconnect, monitor }] of attempt.pendingMemos) {
      const slot = attempt.slots.get(identity)
      if (slot?.kind === "memo" && slot.disconnect === disconnect) {
        slot.activate()
      } else {
        disconnect()
        attempt.pendingMemos.delete(identity)
        attempt.contextReads.delete(monitor)
      }
    }
    this.scheduler.scheduleSubscription(() => {
      if (this.isMounted) {
        subscribeContexts(attempt.contextReads)
        // A ref can rerender the root before this commit's effects run.
        this.publishedEventSlots = attempt.slots
        for (const slot of attempt.slots.values()) {
          if (slot.kind === "event") {
            slot.event.publish(slot.callback, attempt.context.providers)
          }
        }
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
      attempt.pendingMemos.clear()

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

  public claim(identity: string, kind: Slot["kind"]): Slot | undefined {
    const { attempt } = this

    if (attempt === null) {
      throw new Error("Hooks can only be called while a component renders.")
    }

    if (attempt.slots.has(identity)) {
      throw new Error(
        `Duplicate hook identity ${identity}. Wrap repeated calls in "keyed" with a distinct key for each call.`,
      )
    }

    const slot = (kind === "event" ? this.publishedEventSlots : this.slots)?.get(identity)

    // Reserve even a new identity before evaluating a hook callback.
    attempt.slots.set(identity, slot ?? { kind: "ref", value: undefined })

    return slot
  }

  public store(identity: string, slot: Slot): void {
    this.attempt?.slots.set(identity, slot)
  }

  public memoIsCurrent(slot: MemoSlot): boolean {
    if (slot.invalidated()) {
      return false
    }

    for (const [provider, value] of slot.contexts ?? []) {
      if (!Object.is(providerValue(provider), value)) {
        return false
      }
    }

    const { attempt } = this
    if (attempt !== null) {
      // A failed attempt can reuse a memo and then lose the instance that owned it.
      attempt.cachedMemos.add(slot.retain(attempt.invalidate))
      for (const [provider, value] of slot.contexts ?? []) {
        attempt.cachedContexts.set(provider, value)
      }
    }

    return true
  }

  public readsProvider(provider: ProviderState): boolean {
    if (this.boundaryState?.providers.has(provider)) {
      return true
    }

    const render = this.committedRender

    if (render === undefined) {
      return false
    }

    if (render.cachedContexts.has(provider)) {
      return true
    }

    for (const reads of render.contextReads.values()) {
      if (reads.has(provider)) {
        return true
      }
    }

    return false
  }

  public computeMemo<TValue>(
    identity: string,
    dependencies: ReadonlyArray<unknown>,
    compute: (monitor: Monitor) => TValue,
  ): TValue {
    const { attempt } = this
    if (attempt === null) {
      throw new Error("Hooks can only be called while a component renders.")
    }

    const factory = new MonitorFactory()
    let invalidated = false
    let { invalidate }: { invalidate: VoidFunction | undefined } = attempt
    const retries = new Set<VoidFunction>()
    const stop = factory.connect(() => {
      invalidated = true
      invalidate?.()
      for (const retry of retries) {
        retry()
      }
    })
    const disconnect = () => {
      invalidate = undefined
      if (retries.size === 0) {
        stop()
      }
    }
    const monitor = factory.create()
    attempt.pendingMemos.set(identity, { disconnect, monitor })
    let completed = false
    let value: TValue | undefined
    try {
      value = compute(monitor)
      completed = true
      return value
    } finally {
      this.store(identity, {
        kind: "memo",
        value,
        dependencies,
        contexts: attempt.contextReads.get(monitor),
        disconnect,
        invalidated: () => !completed || invalidated,
        activate: () => {
          invalidate = this.requestMemoRender
        },
        retain: (retry) => {
          retries.add(retry)
          return () => {
            retries.delete(retry)
            if (invalidate === undefined && retries.size === 0) {
              stop()
            }
          }
        },
      })
    }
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

  public transferFailedSubscriptionsTo(retained: Set<VoidFunction>): void {
    if (this.boundaryState !== undefined) {
      for (const disconnect of this.boundaryState.subscriptions) {
        retained.add(disconnect)
      }

      this.boundaryState.subscriptions.clear()
    }
  }

  public unmount(): void {
    unmount({ kind: "component", instance: this })
  }

  public get hiddenContent(): Rendered {
    return this.boundaryState?.showingFallback ? this.boundaryState.content : null
  }

  public dispose(cleanup: Cleanup): void {
    if (!this.isMounted) {
      return
    }

    this.isMounted = false
    this.scheduler.unscheduleRender(this)
    this.committedRender?.disconnect()
    this.committedRender = undefined

    for (const disconnect of this.pendingCommits) {
      disconnect()
    }

    this.pendingCommits.clear()
    this.clearSubscriptions()
    disposeRendered(this.output, cleanup)
    disposeRendered(this.hiddenContent, cleanup)

    for (const slot of this.slots.values()) {
      if (slot.kind === "effect") {
        cleanup(() => slot.dispose())
      } else if (slot.kind === "memo") {
        slot.disconnect()
      }
    }

    this.slots.clear()
    this.publishedEventSlots = undefined
    remove(this.anchor)
  }
}

export type { Attempt, RenderContext, Slot }
export { Instance }
