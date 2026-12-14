import { ROOT_STATE, type Root } from "./root"

/**
 * Test utility for running an action and settling this root's pending work.
 * Call from test code outside the component render and lifecycle cycle, including
 * outside event handlers, timers, and promise continuations defined by components.
 * Await the result for every action. Omit the action to flush pending work.
 * A callback failure takes precedence over a scheduled failure.
 */
async function act(
  root: Root,
  action?: VoidFunction | (() => PromiseLike<unknown>),
): Promise<void> {
  const { scheduler } = root[ROOT_STATE]
  let failure: { error: unknown } | undefined
  let unsubscribe: VoidFunction | undefined

  try {
    const result = action?.()

    if (result && typeof result.then === "function") {
      unsubscribe = scheduler.onError((error) => {
        failure ??= { error }
      })

      await result
    }
  } catch (error) {
    try {
      scheduler.flush()
    } catch {
      // Preserve the explicit callback failure.
    }
    throw error
  } finally {
    unsubscribe?.()
  }

  if (failure !== undefined) {
    throw failure.error
  }

  scheduler.flush()
}

export { act }
