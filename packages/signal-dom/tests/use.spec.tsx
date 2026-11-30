// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  SuspenseBoundary,
  mount,
  read,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { type Deferred, deferred, render } from "./helpers"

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
      read(tick)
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
    const value = deferred<string>()

    const Content = () => <p>{use(value.promise)}</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(value.promise).toHaveProperty("status", "pending")
    expect(value.promise).not.toHaveProperty("value")
    expect(value.promise).not.toHaveProperty("reason")

    await act(async () => {
      value.reject(reason)
      await value.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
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
    if (!read(active)) {
      return <p>inactive</p>
    }

    let sum = 0

    for (const promise of promises) {
      sum += use(promise)
    }

    const label = useRef("sum")

    return (
      <p>
        {label}: {sum + read(count)}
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

it("reads a promise-like value", async () => {
  const value = deferred<string>()
  const thenable: PromiseLike<string> = {
    // biome-ignore lint/suspicious/noThenProperty: intentionally exercises the PromiseLike API
    then: value.promise.then.bind(value.promise),
  }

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

it("requires a rendering component", () => {
  const promise = Promise.resolve(1)

  expect(() => use(promise)).toThrow("use can only be called while a component renders")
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
        {value}:{read(tick)}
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
        {result}:{read(tick)}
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
