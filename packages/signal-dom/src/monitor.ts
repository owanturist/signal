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
      "use can only be called during rendering, hook callbacks, ref callbacks, or JSX event handlers. Use untracked for reads elsewhere.",
    )
  }

  return currentMonitor
}

export { getActiveMonitor, runWithMonitor, untrackedMonitor }
