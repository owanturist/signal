import { Signal, untracked } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: Verify that the plugin recognizes namespace imports.
import * as dom from "@owanturist/signal-dom"
import { createContext, use as read, useEffect, useEvent } from "@owanturist/signal-dom"

const source = Signal(1)
const Count = createContext(0)
const cached = Promise.resolve(1)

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
