import { type Monitor, untracked } from "@owanturist/signal"

const untrackedMonitor = untracked((monitor) => monitor)
let currentMonitor: null | Monitor = null

/**
 * Supplies a monitor only for the synchronous execution of `execute`.
 * A null monitor disables `use` calls.
 */
function runWithMonitor<TResult>(monitor: null | Monitor, execute: () => TResult): TResult {
  const previous = currentMonitor

  currentMonitor = monitor

  try {
    return execute()
  } finally {
    currentMonitor = previous
  }
}

function getActiveMonitor(): Monitor {
  if (currentMonitor == null) {
    throw new Error(
      'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
    )
  }

  return currentMonitor
}

export { getActiveMonitor, runWithMonitor, untrackedMonitor }
