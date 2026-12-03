import { type Monitor, Signal } from "@owanturist/signal"

import { type Context, readContextFallback } from "./context"
import { untrackedMonitor } from "./monitor"

class ProviderState {
  public readonly signal: Signal<{ readonly value: unknown }>

  public constructor(value: unknown) {
    this.signal = Signal({ value }, { equals: (left, right) => Object.is(left.value, right.value) })
  }
}

type ProviderEnvironment = ReadonlyMap<Context<never>, ProviderState>
type ContextReads = Map<ProviderState, Monitor>
type ContextValues = ReadonlyMap<ProviderState, unknown>

const EMPTY_PROVIDERS: ProviderEnvironment = new Map()
let current: {
  readonly providers: ProviderEnvironment
  readonly values?: ContextValues
  readonly reads?: ContextReads
} = { providers: EMPTY_PROVIDERS }

function runWithProviders<TResult>(
  providers: ProviderEnvironment,
  execute: () => TResult,
  values?: ContextValues,
  reads?: ContextReads,
): TResult {
  const previous = current
  current = { providers, values, reads }

  try {
    return execute()
  } finally {
    current = previous
  }
}

function readContext(context: Context<never>, monitor: Monitor, source: object): unknown {
  const provider = current.providers.get(context)

  if (provider === undefined) {
    return readContextFallback(context, source)
  }

  let activeMonitor = monitor

  if (current.reads !== undefined && monitor !== untrackedMonitor) {
    // Subscribe successful render attempts after provider publication. Failed
    // attempts attach during rollback when their retry dependencies are retained.
    current.reads.set(provider, monitor)

    activeMonitor = untrackedMonitor
  }

  if (current.values?.has(provider)) {
    return current.values.get(provider)
  }

  return provider.signal.read(activeMonitor).value
}

function subscribeContexts(reads: ContextReads): void {
  for (const [provider, monitor] of reads) {
    provider.signal.read(monitor)
  }
}

export type { ContextReads, ContextValues, ProviderEnvironment }
export { EMPTY_PROVIDERS, ProviderState, readContext, runWithProviders, subscribeContexts }
