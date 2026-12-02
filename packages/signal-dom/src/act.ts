import { ROOT_STATE, type Root } from "./root"

/**
 * Test utility for running an action and settling this root's pending work.
 * Call from test code outside the component render and lifecycle cycle, including
 * outside event handlers, timers, and promise continuations defined by components.
 * Synchronous actions settle before returning; await actions that return a promise.
 * An async callback rejection takes precedence over a scheduled failure;
 * its writes still receive a settling attempt.
 */
function act(root: Root, action: () => PromiseLike<unknown>): Promise<void>
function act(root: Root, action: VoidFunction): void
function act(
  root: Root,
  action: VoidFunction | (() => PromiseLike<unknown>),
): void | Promise<void> {
  const result = action()
  const { scheduler } = root[ROOT_STATE]

  if (result && typeof result.then === "function") {
    let failure: { error: unknown } | undefined

    const unsubscribe = scheduler.onError((error) => {
      failure ??= { error }
    })

    return Promise.resolve(result)
      .then(
        () => {
          if (failure !== undefined) {
            throw failure.error
          }

          scheduler.flush()
        },
        (error: unknown) => {
          // The action's own rejection wins, but writes still settle before it rejects.
          try {
            scheduler.flush()
          } catch {
            // Preserve the explicit callback failure.
          }
          throw error
        },
      )
      .finally(unsubscribe)
  }

  scheduler.flush()
}

export { act }
