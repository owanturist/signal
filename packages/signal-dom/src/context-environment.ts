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
type ContextReads = Map<Monitor, Map<ProviderState, unknown>>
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

function providerValue(provider: ProviderState): unknown {
  return current.values?.has(provider)
    ? current.values.get(provider)
    : provider.signal.read(untrackedMonitor).value
}

function readContext(context: Context<never>, monitor: Monitor, source: object): unknown {
  const provider = current.providers.get(context)

  if (provider === undefined) {
    return readContextFallback(context, source)
  }

  if (current.values === undefined) {
    return provider.signal.read(monitor).value
  }

  const value = providerValue(provider)

  if (current.reads !== undefined && monitor !== untrackedMonitor) {
    // Attach render subscriptions after the staged provider values publish.
    let providers = current.reads.get(monitor)
    if (providers === undefined) {
      providers = new Map()
      current.reads.set(monitor, providers)
    }
    providers.set(provider, value)
  }

  return value
}

function subscribeContexts(reads: ContextReads): void {
  for (const [monitor, providers] of reads) {
    for (const provider of providers.keys()) {
      provider.signal.read(monitor)
    }
  }
}

export type { ContextReads, ContextValues, ProviderEnvironment }
export {
  EMPTY_PROVIDERS,
  ProviderState,
  providerValue,
  readContext,
  runWithProviders,
  subscribeContexts,
}
