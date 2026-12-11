import type { ProviderEnvironment } from "./context-environment"
import { type EventCallback, invokeEventCallback } from "./event-callback"
import { assertOutsideRender } from "./execution"

function createEvent() {
  let committed: { callback: EventCallback; providers: ProviderEnvironment } | undefined

  return {
    invoke(this: unknown, ...args: Array<unknown>): unknown {
      assertOutsideRender("useEvent callback")

      if (committed === undefined) {
        throw new Error('Cannot call a "useEvent" callback before it commits.')
      }

      const { callback, providers } = committed

      return invokeEventCallback("use-event-callback", providers, callback, this, args)
    },
    publish(callback: EventCallback, providers: ProviderEnvironment): void {
      committed = { callback, providers }
    },
  }
}

interface EventSlot {
  readonly kind: "event"
  readonly event: ReturnType<typeof createEvent>
  readonly callback: EventCallback
}

export type { EventSlot }
export { createEvent }
