import { type ProviderEnvironment, runWithProviders } from "./context-environment"
import { runWithMonitor, untrackedMonitor } from "./monitor"
import { runAsOwner } from "./owner"

type EventCallback = (this: never, ...args: never) => unknown

function invokeEventCallback(
  owner: "event-handler" | "use-event-callback",
  providers: ProviderEnvironment,
  callback: EventCallback,
  receiver: unknown,
  args: ReadonlyArray<unknown>,
): unknown {
  return runAsOwner(owner, () =>
    runWithProviders(providers, () =>
      runWithMonitor(untrackedMonitor, () => Reflect.apply(callback, receiver, args)),
    ),
  )
}

export type { EventCallback }
export { invokeEventCallback }
