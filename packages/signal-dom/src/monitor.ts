import { type Monitor, untracked } from "@owanturist/signal"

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

function getMonitor(): Monitor {
  return currentMonitor
}

export { getMonitor, runWithMonitor }
