import { Signal, untracked } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: Verify that the plugin recognizes namespace imports.
import * as dom from "@owanturist/signal-dom"
import { createContext, use as read, useEffect, useEvent } from "@owanturist/signal-dom"

const source = Signal(1)
const Count = createContext(0)
const cached = Promise.resolve(1)
const items = [1, 2]
const sources = Promise.resolve(source)
const log = (value: unknown) => value
async function* stream() {
  yield await cached
}

export const App = () => {
  const invoke = useEvent(() => read(source))
  const value = read(source)
  setTimeout(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A timer invokes this read through an assertion.
    expect(() => read(source)).toThrow()
  }, 0)
  globalThis.setInterval(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: An interval has no context monitor.
    dom.use(Count)
  }, 0)
  queueMicrotask(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A microtask cannot call a contextual reader.
    read((monitor) => source.read(monitor))
  })
  function frame() {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A locally declared animation callback is deferred.
    return read(cached)
  }
  requestAnimationFrame(frame)
  cached.then(
    () => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A fulfillment handler cannot read a signal through use.
      return dom.use(source)
    },
    () => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The second then callback is also deferred.
      return read(Count)
    },
  )
  cached
    .catch(() => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A catch handler cannot call use.
      return read(source)
    })
    .finally(() => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A finally handler cannot call use.
      read(source)
    })
  const afterAwait = useEvent(async () => {
    read(source)
    const offset = await cached
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A sequential await ends access to the event monitor.
    return read(source) + offset
  })
  const repeatedRead = useEvent(async () => {
    read(source)
    await cached
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The identical statement above runs before suspension.
    read(source)
  })
  const afterAssignment = useEvent(async () => {
    let result = read(source)
    result += 1
    result = await cached
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Awaiting the assigned value ends monitor access.
    return result + read(source)
  })
  const afterBranchAwait = useEvent(async (suspend: boolean) => {
    if (suspend) {
      await cached
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The read follows the await in the same branch.
      return read(source)
    }
    return read(source)
  })
  setTimeout(async () => {
    await cached
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The scheduled callback reports this read once.
    read(source)
  }, 0)
  useEffect(() => {
    dom.use(source)
  }, [])
  setTimeout(invoke, 0)
  cached.then(() => invoke())
  cached.then(() => untracked(source))
  cached.then(() => value)
  cached.then(afterAwait)
  cached.then(repeatedRead)
  cached.then(afterAssignment)
  cached.then(() => afterBranchAwait(true))
  return (
    <button
      type="button"
      onClick={async () => {
        await cached
        invoke()
      }}
    >
      Read
    </button>
  )
}

export const Schedule = (setTimeout: (fn: () => number) => void) => {
  setTimeout(() => read(source))
  return null
}

export const Shadowed = (use: (value: number) => void) => {
  queueMicrotask(() => use(0))
}

export const Branching = () => {
  const afterIf = useEvent(async (flag: boolean) => {
    if (flag) {
      await cached
    }
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The read follows an if branch that may suspend.
    return read(source)
  })
  const afterSynchronousIf = useEvent(async (flag: boolean) => {
    let offset = 0
    if (flag) {
      offset = 1
    } else {
      log(offset)
    }
    const unsuspended = read(source) + offset
    await cached
    return unsuspended
  })
  const afterNestedAsyncIf = useEvent(async (flag: boolean) => {
    let later = async () => 0
    if (flag) {
      later = async () => await cached
    }
    const outerRead = read(source)
    return outerRead + (await later())
  })
  const afterElse = useEvent(async (flag: boolean) => {
    if (flag) {
      read(source)
    } else {
      await cached
    }
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The read follows an else branch that may suspend.
    read(Count)
  })
  const siblingBranch = useEvent(async (flag: boolean) => {
    let result = 0
    if (flag) {
      result = await cached
    } else {
      result = read(source)
    }
    return result
  })
  const afterReturningBranch = useEvent(async (flag: boolean) => {
    if (flag) {
      await cached
      return 0
    }
    const synchronous = read(source)
    return synchronous
  })
  const nestedAwait = useEvent(async () => {
    const total = 1 + (await cached)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: An await nested in an initializer expression suspends.
    return total + read(source)
  })
  const awaitedArgument = useEvent(async () => {
    log(await cached)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: An await in a call argument suspends.
    read(source)
  })
  const readOfAwaited = useEvent(async () => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The reader runs after its awaited argument.
    return read(await sources)
  })
  const readBeforeOperand = useEvent(async () => {
    const before = read(source) + (await cached)
    return before
  })
  const conditionalAwait = useEvent(async (flag: boolean) => {
    const value = flag ? await cached : 0
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A conditional operand may suspend.
    return value + read(source)
  })
  const conditionalSibling = useEvent(async (flag: boolean) => {
    const other = flag ? await cached : read(source)
    return other
  })
  const logicalAwait = useEvent(async (flag: boolean) => {
    const value = flag && (await cached)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A short-circuit operand may suspend.
    return [value, read(source)]
  })
  const loopIteration = useEvent(async () => {
    for (const item of items) {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A later iteration starts after the previous await.
      read(source)
      // biome-ignore lint/performance/noAwaitInLoops: Each iteration suspends on purpose.
      await item
    }
  })
  const whileIteration = useEvent(async (count: number) => {
    let remaining = count
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A while test runs again after the body suspends.
    while (remaining > read(source)) {
      // biome-ignore lint/performance/noAwaitInLoops: Each iteration suspends on purpose.
      remaining = await cached
    }
  })
  const continueIteration = useEvent(async (flag: boolean) => {
    for (let index = 0; index < 2; index += 1) {
      if (flag) {
        // biome-ignore lint/performance/noAwaitInLoops: The branch suspends before continuing.
        await cached
        // biome-ignore lint/style/noContinue: Verify that continue carries the suspension.
        continue
      }
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Continue carries the suspension into the next iteration.
      read(Count)
    }
  })
  const breakIteration = useEvent(async (flag: boolean) => {
    for (const item of items) {
      const current = read(source) + item
      if (flag) {
        // biome-ignore lint/performance/noAwaitInLoops: The branch suspends before breaking.
        await cached
        break
      }
      log(current)
    }
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Break carries the suspension past the loop.
    read(Count)
  })
  const forAwaitIteration = useEvent(async () => {
    for await (const item of stream()) {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Each for await step suspends before the body.
      log(read(source) + item)
    }
  })
  const afterForAwait = useEvent(async () => {
    for await (const item of stream()) {
      log(item)
    }
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Leaving a for await loop suspends.
    read(Count)
  })
  const labeledBreak = useEvent(async (flag: boolean) => {
    // biome-ignore lint/suspicious/noConfusingLabels: Verify that a labeled break carries the suspension.
    outer: {
      if (flag) {
        await cached
        break outer
      }
      return
    }
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A labeled break carries the suspension.
    dom.use(source)
  })
  const caughtAwait = useEvent(async () => {
    try {
      await cached
    } catch {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The catch clause may start after the try block suspends.
      dom.use(Count)
    }
  })
  const finallyAwait = useEvent(async (flag: boolean) => {
    try {
      if (flag) {
        await cached
        return 1
      }
    } finally {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: The finally clause also runs after an early return.
      dom.use(source)
    }
    return 0
  })
  const synchronousTry = useEvent(async () => {
    try {
      read(source)
    } catch {
      untracked(source)
    } finally {
      log(read(Count))
    }
    await cached
  })
  const fallthroughCase = useEvent(async (step: number) => {
    switch (step) {
      // @ts-expect-error TS7029 rejects the intentional fallthrough.
      // biome-ignore lint/suspicious/noFallthroughSwitchClause: Verify that fallthrough carries the suspension.
      case 1:
        await cached
      case 2:
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A suspended case falls through.
        dom.use(source)
        break
      case 3:
        await cached
        break
      default:
        dom.use(Count)
    }
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: A suspended case breaks out of the switch.
    return read(Count)
  })
  const inlineIterator = useEvent(async () => {
    await cached
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: An inline iterator callback runs after the await.
    return items.map(() => read(source))
  })
  const nestedAsync = useEvent(async () => {
    await cached
    return async () => read(source)
  })
  return [
    afterIf,
    afterSynchronousIf,
    afterNestedAsyncIf,
    afterElse,
    siblingBranch,
    afterReturningBranch,
    nestedAwait,
    awaitedArgument,
    readOfAwaited,
    readBeforeOperand,
    conditionalAwait,
    conditionalSibling,
    logicalAwait,
    loopIteration,
    whileIteration,
    continueIteration,
    breakIteration,
    forAwaitIteration,
    afterForAwait,
    labeledBreak,
    caughtAwait,
    finallyAwait,
    synchronousTry,
    fallthroughCase,
    inlineIterator,
    nestedAsync,
  ].length
}
