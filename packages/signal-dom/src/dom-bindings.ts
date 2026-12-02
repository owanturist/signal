import type { ReadableSignal } from "@owanturist/signal"
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import { captureError, getErrorBoundary } from "./error-handler"
import { duringRender } from "./execution"
import type { Instance } from "./instance"
import { runWithMonitor } from "./monitor"
import { runAsOwner } from "./owner"
import { isReadableSignal, readSignal } from "./readable-signal"
import type { Scheduler } from "./scheduler"

type Patch = (previous: unknown, value: unknown) => void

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

  public update(): void {
    this.scheduler.unscheduleBinding(this)

    if (this.isDisposed) {
      return
    }

    const monitor = this.factory.create()

    try {
      runAsOwner("dom-property", () =>
        runWithMonitor(null, () => {
          const value = duringRender(() => readSignal(this.signal, monitor, "dom-property"))

          this.patch(this.value, value)
          this.value = value
        }),
      )
    } catch (error) {
      const boundary = getErrorBoundary(this.errorBoundary)

      if (boundary !== null) {
        // Dispose the DOM binding, but let its failed reads trigger a boundary retry.
        this.isRetained = true
        boundary.boundary.subscriptions.add(
          this.factory.connect(() =>
            (getErrorBoundary(boundary) ?? boundary.context.boundary)?.requestRetry(),
          ),
        )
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
): void {
  const existing = bindings.get(element)
  const current = existing?.get(name)

  if (current !== undefined && current.signal === value) {
    current.errorBoundary = errorBoundary
    current.update()

    return
  }

  const before = current === undefined ? previous : current.value

  current?.dispose()
  existing?.delete(name)

  if (isReadableSignal(value)) {
    const binding = new PropBinding(
      value,
      scheduler,
      CONTROLLED_PROPERTIES.has(name) && element.localName !== "option",
      before,
      patch,
      errorBoundary,
    )
    const next = existing ?? new Map<string, PropBinding>()

    next.set(name, binding)
    bindings.set(element, next)
    binding.update()
  } else {
    patch(before, value)
  }
}

function disposeBindings(element: Element): void {
  for (const binding of bindings.get(element)?.values() ?? []) {
    binding.dispose()
  }

  bindings.delete(element)
}

export { CONTROLLED_PROPERTIES, disposeBindings, patchBinding }
