import { type Monitor, type ReadableSignal, untracked } from "@owanturist/signal"

const untrackedMonitor = untracked((monitor) => monitor)
let currentMonitor: Monitor = untrackedMonitor

/**
 * Supplies a monitor only for the synchronous execution of `execute`.
 * A null monitor explicitly suspends tracking.
 */
function runWithMonitor<TResult>(monitor: null | Monitor, execute: () => TResult): TResult {
  const previous = currentMonitor

  currentMonitor = monitor ?? untrackedMonitor

  try {
    return execute()
  } finally {
    currentMonitor = previous
  }
}

/**
 * Reads through the active render or effect monitor, or untracked elsewhere.
 */
function read<TValue>(signal: ReadableSignal<TValue>): TValue

/**
 * Supplies the active monitor to custom readers or reads of multiple signals.
 */
function read<TResult>(reader: (monitor: Monitor) => TResult): TResult

function read<TResult>(reader: ReadableSignal<TResult> | ((monitor: Monitor) => TResult)): TResult {
  return typeof reader === "function" ? reader(currentMonitor) : reader.read(currentMonitor)
}

export { read, runWithMonitor }
