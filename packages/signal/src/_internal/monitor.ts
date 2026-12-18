import type { MonitorEmitter } from "./monitor-emitter"

const MONITOR_KEY = Symbol("monitor")

/**
 * @version 1.0.0
 */
interface Monitor {
  readonly [MONITOR_KEY]: null | MonitorEmitter
}

const UNTRACKED_MONITOR = {
  [MONITOR_KEY]: null,
} satisfies Monitor

function createMonitor(emitter: MonitorEmitter): Monitor {
  return {
    [MONITOR_KEY]: emitter,
  }
}

function attachToMonitor(monitor: Monitor, emitters: Set<WeakRef<MonitorEmitter>>): void {
  monitor[MONITOR_KEY]?._attachTo(emitters)
}

let implicitMonitor: Monitor = UNTRACKED_MONITOR

function injectMonitor<TResult>(
  execute: (_monitor: Monitor) => TResult,
  monitor: Monitor,
): TResult {
  const prevMonitor = implicitMonitor

  implicitMonitor = monitor

  try {
    return execute(monitor)
  } finally {
    // restore even when the execution throws, otherwise the later implicit reads subscribe the wrong monitor
    implicitMonitor = prevMonitor
  }
}

function extractMonitor(): Monitor {
  return implicitMonitor
}

export type { Monitor }
export { UNTRACKED_MONITOR, attachToMonitor, createMonitor, extractMonitor, injectMonitor }
