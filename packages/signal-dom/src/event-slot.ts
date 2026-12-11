import { type ProviderEnvironment, runWithProviders } from "./context-environment"
import { assertOutsideRender } from "./execution"
import { runWithMonitor, untrackedMonitor } from "./monitor"
import { runAsOwner } from "./owner"

type EventCallback = (this: never, ...args: never) => unknown

function createEvent() {
  let committed: { callback: EventCallback; providers: ProviderEnvironment } | undefined

  return {
    invoke(this: unknown, ...args: Array<unknown>): unknown {
      assertOutsideRender("useEvent callback")

      if (committed === undefined) {
        throw new Error('Cannot call a "useEvent" callback before it commits.')
      }

      const { callback, providers } = committed

      return runWithProviders(providers, () =>
        runAsOwner("use-event-callback", () =>
          runWithMonitor(untrackedMonitor, () => Reflect.apply(callback, this, args)),
        ),
      )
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

export type { EventCallback, EventSlot }
export { createEvent }
