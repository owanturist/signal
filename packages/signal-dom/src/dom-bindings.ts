import type { ReadableSignal } from "@owanturist/signal"
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import type { Commit } from "./commit"
import { captureError, getErrorBoundary } from "./error-handler"
import { duringRender } from "./execution"
import type { Instance } from "./instance"
import { runWithMonitor } from "./monitor"
import { runAsOwner } from "./owner"
import type { Preparation } from "./preparation"
import { isReadableSignal, readSignal } from "./readable-signal"
import type { Scheduler } from "./scheduler"

type Patch = (previous: unknown, value: unknown, commit?: Commit) => void

const CONTROLLED_PROPERTIES = new Set(["value", "checked", "selected"])
const bindings = new WeakMap<Element, Map<string, PropBinding>>()

class PropBinding {
  private readonly factory = new MonitorFactory()
  private readonly disconnect: VoidFunction
  private isDisposed = false
  private isRetained = false

  public constructor(
    public readonly signal: ReadableSignal<unknown>,
    private readonly scheduler: Scheduler,
    public readonly isControlled: boolean,
    public value: unknown,
    private readonly patch: Patch,
    public errorBoundary: Instance | null,
  ) {
    this.disconnect = this.factory.connect(() => this.scheduler.scheduleBinding(this))
  }

  public run(): void {
    try {
      this.update()
    } catch (error) {
      if (!captureError(this.errorBoundary, error)) {
        throw error
      }
    }
  }

  public update(preparation?: Preparation): void {
    this.scheduler.unscheduleBinding(this)

    if (this.isDisposed) {
      return
    }

    const monitor = this.factory.create()

    try {
      runAsOwner("dom-property", () =>
        runWithMonitor(null, () => {
          const value = duringRender(() => readSignal(this.signal, monitor, "dom-property"))

          this.patch(this.value, value, preparation?.commit)
          this.value = value
        }),
      )
    } catch (error) {
      const boundary = getErrorBoundary(this.errorBoundary)

      if (boundary !== null) {
        // Dispose the DOM binding, but let its failed reads trigger a boundary retry.
        const disconnect = this.factory.connect(() =>
          (getErrorBoundary(boundary) ?? boundary.context.boundary)?.requestRetry(),
        )

        this.isRetained = true

        if (preparation === undefined) {
          boundary.boundary.subscriptions.add(disconnect)
        } else {
          preparation.retainSubscription(disconnect)
        }
      }

      throw error
    }
  }

  public dispose(): void {
    this.isDisposed = true
    this.scheduler.unscheduleBinding(this)
    if (!this.isRetained) {
      this.disconnect()
    }
  }
}

function patchBinding(
  scheduler: Scheduler,
  element: Element,
  name: string,
  previous: unknown,
  value: unknown,
  patch: Patch,
  errorBoundary: Instance | null,
  preparation: Preparation,
): void {
  const existing = bindings.get(element)
  const current = existing?.get(name)
  const before = current === undefined ? previous : current.value
  const { commit } = preparation
  const next = existing ?? new Map<string, PropBinding>()
  let binding: PropBinding | undefined

  if (current !== undefined) {
    commit.after(() => current.dispose())
  }

  if (isReadableSignal(value)) {
    binding = new PropBinding(
      value,
      scheduler,
      CONTROLLED_PROPERTIES.has(name) && element.localName !== "option",
      before,
      patch,
      errorBoundary,
    )
    next.set(name, binding)
    bindings.set(element, next)
  } else {
    next.delete(name)
  }

  commit.record(() => {
    binding?.dispose()

    if (current === undefined) {
      next.delete(name)
    } else {
      next.set(name, current)
    }

    if (existing === undefined) {
      bindings.delete(element)
    }
  })

  if (binding === undefined) {
    patch(before, value, commit)
  } else {
    binding.update(preparation)
  }
}

function disposeBindings(element: Element): void {
  for (const binding of bindings.get(element)?.values() ?? []) {
    binding.dispose()
  }

  bindings.delete(element)
}

export { CONTROLLED_PROPERTIES, disposeBindings, patchBinding }
