import type { Destructor } from "@owanturist/signal"

import type { EventCallback } from "./event-callback"
import { getOwner } from "./owner"

function requireCompiler(hook: string, ..._args: ReadonlyArray<unknown>): never {
  getOwner(hook)

  throw new Error(`The "${hook}" hook requires the signal-dom hooks compiler.`)
}

/**
 * Retains the initial value directly for this call site's lifetime, without a wrapper.
 * Requires the signal-dom hooks compiler. Enclosing keys and custom hook scopes define its identity.
 *
 * A function is a lazy initializer, called once with no arguments.
 * Both `use(signal)` and `untracked(signal)` read without subscribing during initialization.
 * To retain a function, return it from an initializer. Its later reads follow
 * the context where that function is called.
 * Later initial arguments do not replace the saved value.
 * Initializers cannot register hooks; promise reads may suspend their render.
 *
 * The first committed render that skips this hook drops the value.
 * Calling it again starts a fresh lifetime. Declare it before a branch or early return
 * when its value should survive that branch becoming inactive.
 */
function useRef<TValue>(initial: TValue | (() => TValue)): TValue {
  return requireCompiler("useRef", initial)
}

/**
 * Caches a factory's result for this call site's active lifetime. Requires the hooks compiler.
 * Dependencies are compared by length and Object.is. Signal and context reads through
 * `use` also invalidate the cache, independently of the dependency array. A new
 * result replaces those subscriptions when it commits. A committed render that
 * skips the call discards the cache.
 *
 * The factory runs synchronously during render without arguments. A pending promise
 * read through `use` suspends the component. The factory cannot register hooks.
 *
 * To memoize a function, return it from the factory. Its reads follow where it is called.
 */
function useMemo<TValue>(factory: () => TValue, dependencies: ReadonlyArray<unknown>): TValue {
  return requireCompiler("useMemo", factory, dependencies)
}

/**
 * Returns a stable function that calls the latest committed callback.
 * Requires the hooks compiler. A committed skip starts a new lifetime on re-entry.
 *
 * Call the returned function outside render. Its synchronous `use` reads are
 * untracked and resolve context from the registering component's providers.
 */
function useEvent<TCallback extends EventCallback>(callback: TCallback): TCallback {
  return requireCompiler("useEvent", callback)
}

/**
 * Runs `listener()` after the first commit. Requires the signal-dom hooks compiler.
 * Enclosing keys and custom hook scopes define its identity.
 *
 * Dependencies are compared by length and Object.is; their number can change.
 * An empty array skips render-driven re-runs. Omitted or undefined dependencies
 * request a run after every render.
 *
 * The listener receives no arguments. Synchronous signals read through `use`
 * also trigger re-runs, independently of the dependency array. Each run replaces
 * those subscriptions. The runtime provides the effect's tracked monitor to `use`;
 * promise reads and hook registration still require component rendering.
 * Cleanup supplies an untracked monitor to `use`. Use `untracked` for reads
 * in timers and promise continuations.
 *
 * Re-runs wait for this root's pending renders and use the latest render's closure.
 * The listener's returned cleanup runs untracked before a re-run, when a committed
 * render skips this hook, or on unmount. Calling an inactive hook starts a fresh lifetime.
 * Listeners must be synchronous and return only a cleanup function or undefined.
 */
function useEffect(listener: () => Destructor, dependencies?: ReadonlyArray<unknown>): void {
  requireCompiler("useEffect", listener, dependencies)
}

export { useEffect, useEvent, useMemo, useRef }
