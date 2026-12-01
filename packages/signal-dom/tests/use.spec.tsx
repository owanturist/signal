// @vitest-environment happy-dom

import { type Monitor, type ReadableSignal, Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  SuspenseBoundary,
  act,
  mount,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { type Deferred, deferred, render, text } from "./helpers"

it("reads current signal values outside reactive work", () => {
  const source = Signal(1)

  expect(use(source)).toBe(1)
  expectTypeOf(use(source)).toEqualTypeOf<number>()

  source.write(2)

  expect(use(source)).toBe(2)
})

it.for([{ value: undefined }, { value: null }, { value: "metadata" }])(
  "reads a custom readable with a noncallable then property of $value",
  ({ value: then }, { monitor }) => {
    const log: Array<Monitor> = []

    const source = {
      then,
      read(current: Monitor) {
        log.push(current)

        return 42
      },
    }
    const value = use(source)

    expect(value).toBe(42)
    expectTypeOf(value).toEqualTypeOf<number>()
    expect(log).toStrictEqual([monitor])
  },
)

it.each([
  {
    source: "signal",
    create: (promise: Promise<string>) => Signal(promise),
  },
  {
    source: "reader",
    create: (promise: Promise<string>) => () => promise,
  },
])("returns a promise stored in a $source without suspending", ({ create }) => {
  const value = deferred<string>()
  const source = create(value.promise)
  const result = use(source)

  expect(result).toBe(value.promise)
  expectTypeOf(result).toEqualTypeOf<Promise<string>>()
  expect(result).not.toHaveProperty("status")
})

it.for([{ value: undefined }, { value: null }, { value: "metadata" }])(
  "supplies the untracked monitor to a reader with a noncallable then property of $value",
  ({ value: then }, { monitor }) => {
    const first = Signal(1)
    const second = Signal(2)
    const sum = Object.assign((monitor: Monitor) => first.read(monitor) + second.read(monitor), {
      then,
    })

    expect(use((current) => current)).toBe(monitor)
    expect(use(sum)).toBe(3)
    expectTypeOf(use(sum)).toEqualTypeOf<number>()

    first.write(3)
    second.write(4)

    expect(use(sum)).toBe(7)
  },
)

it("tracks custom readers and multiple signals during render", ({ monitor }) => {
  const log: Array<number> = []

  const first = Signal(1)
  const second = Signal(2)
  const sum = {
    read: (monitor: Monitor) => first.read(monitor) + second.read(monitor),
  }

  const App = () => {
    const value = use((current) => {
      expect(current).not.toBe(monitor)

      return sum.read(current)
    })

    log.push(value)

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("3")
  expect(log).toStrictEqual([3])

  act(root, () => {
    first.write(3)
  })

  expect(text(root)).toBe("5")
  expect(log).toStrictEqual([3, 5])

  act(root, () => {
    second.write(4)
  })

  expect(text(root)).toBe("7")
  expect(log).toStrictEqual([3, 5, 7])

  root.unmount()
})

it("reads in event handlers without subscribing the component", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const source = Signal(1)

  const App = () => {
    log.push("render")

    return (
      <button
        type="button"
        onClick={() => {
          expect(use((current) => current)).toBe(monitor)
          log.push(`click:${use(source)}`)
        }}
      >
        read
      </button>
    )
  }

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("read")
  expect(log).toStrictEqual(["render"])

  await user.click(screen.getByRole("button", { name: "read" }))

  expect(log).toStrictEqual(["render", "click:1"])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", "click:1"])

  await user.click(screen.getByRole("button", { name: "read" }))

  expect(log).toStrictEqual(["render", "click:1", "click:2"])

  unmount()
})

it("leaves reads in promises created during render untracked", async ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)
  const tick = Signal(0)

  const App = () => {
    log.push(`render:${use(tick)}`)
    Promise.resolve().then(() => {
      expect(use((current) => current)).toBe(monitor)
      log.push(`promise:${use(source)}`)
    })

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render:0"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render:0", "promise:1"])

  act(root, () => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render:0", "promise:1"])

  act(root, () => {
    tick.write(1)
  })
  await Promise.resolve()

  expect(log).toStrictEqual(["render:0", "promise:1", "render:1", "promise:2"])

  root.unmount()
})

it("leaves reads in timers created during render untracked", ({ monitor }) => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const source = Signal(1)

  const App = () => {
    log.push("render")
    setTimeout(() => {
      expect(use((current) => current)).toBe(monitor)
      log.push(`timer:${use(source)}`)
    }, 0)

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render"])

  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "timer:1"])

  act(root, () => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", "timer:1"])

  root.unmount()
  vi.useRealTimers()
})

it("restores the untracked monitor when a render throws", ({ monitor }) => {
  const source = Signal(1)

  const App = () => {
    use(source)
    throw new Error("render failed")
  }

  expect(() => mount(<App />)).toThrow("render failed")
  expect(use((current) => current)).toBe(monitor)
  expect(use(source)).toBe(1)
})

it.each(["ready", 0, false, null, undefined])(
  "reads an externally fulfilled value %s on the first render without suspending",
  (value) => {
    const log: Array<string> = []

    const promise = Object.freeze(
      Object.assign(Promise.resolve(value), { status: "fulfilled", value }),
    )

    const Fallback = () => {
      log.push("fallback")

      return <p>loading</p>
    }

    const Content = () => {
      log.push("content")

      return <p>{String(use(promise))}</p>
    }

    render(
      <SuspenseBoundary fallback={<Fallback />}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText(String(value))).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["content"])
  },
)

it.each([new Error("request failed"), null, undefined])(
  "throws an externally rejected reason %s on the first render without suspending",
  async (reason) => {
    const promise = Object.freeze(
      Object.assign(Promise.reject<string>(reason), { status: "rejected", reason }),
    )

    promise.catch(() => undefined)

    const Content = () => <p>{use(promise)}</p>

    await expect(async () => mount(<Content />)).rejects.toBe(reason)
  },
)

it.each([
  {
    status: "fulfilled",
    fields: { value: "ready" },
    settle: (def: Deferred<string>) => def.resolve("ready"),
    expected: "ready",
  },
  {
    status: "rejected",
    fields: { reason: "request failed" },
    settle: (def: Deferred<string>) => def.reject("request failed"),
    expected: "failed",
  },
])(
  "reads an externally $status status on retry before settlement callbacks run",
  async ({ status, fields, settle, expected }) => {
    const log: Array<string> = []

    const value = deferred<string>()
    const tick = Signal(0)
    const promise = Object.assign(value.promise, { status: "pending" })

    const Content = () => {
      use(tick)
      log.push(promise.status)

      return <p>{use(promise)}</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["pending"])

    act(() => {
      Object.assign(promise, { status, ...fields })
      settle(value)
      tick.write(1) // Force a retry before promise settlement callbacks run, using the assigned fields.
    })

    expect(screen.getByText(expected)).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["pending", status])

    await act(async () => {
      await promise.catch(() => undefined)
    })

    expect(log).toStrictEqual(["pending", status])
  },
)

it.each(["ready", undefined])(
  "publishes an ordinary promise's fulfilled value %s",
  async (result) => {
    const value = deferred<typeof result>()

    const Content = () => <p>{String(use(value.promise))}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(value.promise).toHaveProperty("status", "pending")
    expect(value.promise).not.toHaveProperty("value")
    expect(value.promise).not.toHaveProperty("reason")

    await act(async () => {
      value.resolve(result)
      await value.promise
    })

    expect(screen.getByText(String(result))).toBeInTheDocument()
    expect(value.promise).toHaveProperty("status", "fulfilled")
    expect(value.promise).toHaveProperty("value", result)
    expect(value.promise).not.toHaveProperty("reason")
  },
)

it.each([new Error("request failed"), null, undefined])(
  "publishes an ordinary promise's rejection reason %s",
  async (reason) => {
    const log: Array<string> = []

    const value = deferred<string>()

    const Content = () => <p>{use(value.promise)}</p>

    const Fallback = () => {
      log.push("fallback")

      return <p>failed</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<Fallback />}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])
    expect(value.promise).toHaveProperty("status", "pending")
    expect(value.promise).not.toHaveProperty("value")
    expect(value.promise).not.toHaveProperty("reason")

    await act(async () => {
      value.reject(reason)
      await value.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["fallback"])
    expect(value.promise).toHaveProperty("status", "rejected")
    expect(value.promise).toHaveProperty("reason", reason)
    expect(value.promise).not.toHaveProperty("value")
  },
)

it.each(["pending", "loading"])(
  "leaves an external %s status under its provider's control",
  async (status) => {
    const value = deferred<string>()
    const promise = Object.assign(value.promise, { status })

    const Content = () => <p>{use(promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(promise.status).toBe(status)

    await act(async () => {
      value.resolve("ready")
      await promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(promise.status).toBe(status)
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  },
)

it("tracks a frozen ordinary promise without adding status fields", async () => {
  const value = deferred<string>()
  const promise = Object.freeze(value.promise)

  const Content = () => <p>{use(promise)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(promise).not.toHaveProperty("status")

  await act(async () => {
    value.resolve("ready")
    await promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(promise).not.toHaveProperty("status")
})

it("reads promises in branches and loops while preserving the render context", async () => {
  const first = deferred<number>()
  const second = deferred<number>()
  const active = Signal(false)
  const count = Signal(0)
  const promises = [first.promise, second.promise]

  const Content = () => {
    if (!use(active)) {
      return <p>inactive</p>
    }

    let sum = 0

    for (const promise of promises) {
      sum += use(promise)
    }

    const label = useRef("sum")

    return (
      <p>
        {label}: {sum + use(count)}
      </p>
    )
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("inactive")).toBeInTheDocument()

  act(() => {
    active.write(true)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()

  await act(async () => {
    first.resolve(2)
    second.resolve(3)
    await Promise.all(promises)
  })

  expect(screen.getByText("sum: 5")).toBeInTheDocument()

  act(() => {
    count.write(1)
  })

  expect(screen.getByText("sum: 6")).toBeInTheDocument()
})

it.each([
  {
    kind: "object",
    create: (promise: Promise<string>) => ({
      // biome-ignore lint/suspicious/noThenProperty: intentionally exercises the PromiseLike API
      then: promise.then.bind(promise),
    }),
  },
  {
    kind: "callable",
    create: (promise: Promise<string>) =>
      Object.assign(() => "called as a reader", {
        // biome-ignore lint/suspicious/noThenProperty: a callable thenable must be read as a promise
        then: promise.then.bind(promise),
      }),
  },
])("reads a promise-like $kind", async ({ create }) => {
  const value = deferred<string>()
  const thenable = create(value.promise)

  const Content = () => <p>{use(thenable)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(thenable).toHaveProperty("status", "pending")
  expect(thenable).not.toHaveProperty("value")
  expect(thenable).not.toHaveProperty("reason")

  await act(async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(thenable).toHaveProperty("status", "fulfilled")
  expect(thenable).toHaveProperty("value", "ready")
  expect(thenable).not.toHaveProperty("reason")
})

it("requires a rendering component to read promises", () => {
  const promise = Promise.resolve(1)

  expect(() => use(promise)).toThrow("use can only be called while a component renders")
})

it.for([
  {
    kind: "signal",
    read: (source: ReadableSignal<number>) => use(source),
  },
  {
    kind: "reader",
    read: (source: ReadableSignal<number>) => use((monitor) => source.read(monitor)),
  },
  {
    kind: "nested reader",
    read: (source: ReadableSignal<number>) => use(() => use(source)),
  },
])("reads a $kind untracked in a DOM ref callback", ({ read }, { monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  const ref = () => {
    log.push(
      use((current) => current),
      read(source),
    )
  }

  const Content = () => {
    log.push("render")

    return <p ref={ref}>ready</p>
  }

  const { act, unmount } = render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", monitor, 1])

  unmount()

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1, monitor, 2])
})

it("does not inherit an enclosing effect's monitor in a separate root's ref callback", ({
  monitor,
}) => {
  const log: Array<unknown> = []

  const source = Signal(0)

  const App = () => {
    useEffect(() => {
      log.push("effect")

      const { unmount } = render(
        <p
          ref={() => {
            log.push(
              use((current) => current),
              use(source),
            )
          }}
        >
          ready
        </p>,
      )

      return unmount
    }, [])

    return null
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect", monitor, 0])

  act(() => {
    source.write(1)
  })

  expect(log).toStrictEqual(["effect", monitor, 0])

  unmount()

  expect(log).toStrictEqual(["effect", monitor, 0, monitor, 1])
})

it.each([
  { status: "pending", fields: {} },
  { status: "fulfilled", fields: { status: "fulfilled", value: "ready" } },
  { status: "rejected", fields: { status: "rejected", reason: new Error("request failed") } },
])("rejects $status promise reads in a DOM ref callback on attach and detach", ({ fields }) => {
  const log: Array<HTMLParagraphElement | null> = []

  const value = deferred<string>()
  const promise = Object.assign(value.promise, fields)
  const ref = (element: HTMLParagraphElement | null) => {
    expect(() => use(promise)).toThrow("use can only be called while a component renders")

    log.push(element)
  }

  const { unmount } = render(<p ref={ref}>ready</p>)

  const element = screen.getByText("ready")

  expect(log).toStrictEqual([element])

  unmount()

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual([element, null])
})

it("reads a fulfilled promise in a ref initializer and retains its value", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), {
    status: "fulfilled",
    value: "ready",
  })
  const tick = Signal(0)

  const Content = () => {
    const value = useRef(() => {
      log.push("init")

      return use(promise)
    })

    return (
      <p>
        {value}:{use(tick)}
      </p>
    )
  }

  const { act } = render(<Content />)

  expect(screen.getByText("ready:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["init"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByText("ready:1")).toBeInTheDocument()
  expect(log).toStrictEqual(["init"])
})

it("suspends for a pending promise in a ref initializer and retries initialization", async () => {
  const log: Array<string> = []

  const value = deferred<string>()
  const tick = Signal(0)

  const Content = () => {
    const result = useRef(() => {
      log.push("init")

      return use(value.promise)
    })

    return (
      <p>
        {result}:{use(tick)}
      </p>
    )
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["init"])

  await act(async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(screen.getByText("ready:0")).toBeInTheDocument()
  expect(screen.queryByText("loading")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["init", "init"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByText("ready:1")).toBeInTheDocument()
  expect(log).toStrictEqual(["init", "init"])
})

it.each([new Error("request failed"), null, undefined])(
  "throws a rejected promise's reason %s from a ref initializer",
  async (reason) => {
    const promise = Object.assign(Promise.reject<string>(reason), {
      status: "rejected",
      reason,
    })

    promise.catch(() => undefined)

    const Content = () => {
      const value = useRef(() => use(promise))

      return <p>{value}</p>
    }

    await expect(async () => mount(<Content />)).rejects.toBe(reason)
  },
)

it("rejects promise reads in an effect callback even when the value is available", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), {
    status: "fulfilled",
    value: "ready",
  })

  const Content = () => {
    useEffect(() => {
      log.push("effect")

      use(promise)
    }, [])

    return <p>ready</p>
  }

  expect(() => mount(<Content />)).toThrow("use can only be called while a component renders")
  expect(log).toStrictEqual(["effect"])
})

it("rejects promise reads in effect cleanup even when the value is available", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), {
    status: "fulfilled",
    value: "ready",
  })

  const Content = () => {
    useEffect(() => {
      log.push("effect")

      return () => {
        log.push("cleanup")

        use(promise)
      }
    }, [])

    return <p>ready</p>
  }

  const { unmount } = render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect"])

  expect(unmount).toThrow("use can only be called while a component renders")

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["effect", "cleanup"])
})

it("reads a caller-cached dynamic import and renders its component with hooks", async () => {
  const log: Array<string> = []

  const module = import("./fixtures/lazy")

  const Content = () => {
    const { default: LazyContent } = use(module)

    log.push("render")

    return <LazyContent log={log} />
  }

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    await module
  })

  expect(screen.getByText("lazy content")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", "start"])

  unmount()

  expect(log).toStrictEqual(["render", "start", "stop"])
})
