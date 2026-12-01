import type { ReadableSignal } from "@owanturist/signal"
import { MonitorFactory } from "@owanturist/signal/monitor-factory"

import type { ErrorHandler } from "./error-handler"
import { runWithMonitor } from "./monitor"
import { runAsOwner } from "./owner"
import type { Scheduler } from "./scheduler"

type Patch = (previous: unknown, value: unknown) => void

const CONTROLLED_PROPERTIES = new Set(["value", "checked", "selected"])
const bindings = new WeakMap<Element, Map<string, PropBinding>>()

class PropBinding {
  private readonly factory = new MonitorFactory()
  private readonly disconnect: VoidFunction
  private isDisposed = false

  public constructor(
    public readonly signal: ReadableSignal<unknown>,
    private readonly scheduler: Scheduler,
    public readonly isControlled: boolean,
    public value: unknown,
    private readonly patch: Patch,
    public onError: ErrorHandler | undefined,
  ) {
    this.disconnect = this.factory.connect(() => this.scheduler.scheduleBinding(this))
  }

  public run(): void {
    try {
      this.update()
    } catch (error) {
      if (!this.onError?.(error)) {
        throw error
      }
    }
  }

  public update(): void {
    this.scheduler.unscheduleBinding(this)

    if (this.isDisposed) {
      return
    }

    runAsOwner(null, () =>
      runWithMonitor(null, () => {
        const value = this.signal.read(this.factory.create())

        this.patch(this.value, value)
        this.value = value
      }),
    )
  }

  public dispose(): void {
    this.isDisposed = true
    this.scheduler.unscheduleBinding(this)
    this.disconnect()
  }
}

function isReadableSignal(value: unknown): value is ReadableSignal<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "read" in value &&
    typeof value.read === "function"
  )
}

function patchBinding(
  scheduler: Scheduler,
  element: Element,
  name: string,
  previous: unknown,
  value: unknown,
  patch: Patch,
  onError: ErrorHandler | undefined,
): void {
  const existing = bindings.get(element)
  const current = existing?.get(name)

  if (current !== undefined && current.signal === value) {
    current.onError = onError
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
      onError,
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

export { CONTROLLED_PROPERTIES, disposeBindings, isReadableSignal, patchBinding }
