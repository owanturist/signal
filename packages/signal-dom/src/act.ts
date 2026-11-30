import { ROOT_STATE, type Root } from "./root"

/**
 * Runs an action and settles this root's pending renders, bindings, and effects.
 * Synchronous actions settle before returning; await actions that return a promise.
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
      .then(() => {
        if (failure !== undefined) {
          throw failure.error
        }

        scheduler.flush()
      })
      .finally(unsubscribe)
  }

  scheduler.flush()
}

export { act }
