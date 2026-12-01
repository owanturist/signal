import { Signal } from "@owanturist/signal"
import { type Child, SuspenseBoundary, act, mount, use, useEffect } from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"

import { type Deferred, deferred, render, text } from "../helpers"

describe("initial", () => {
  it("replaces the fallback snapshot with resolved content", async () => {
    const value = deferred<string>()

    const Content = () => <p>{use(value.promise)}</p>

    const root = mount(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(text(root)).toBe("loading")

    await act(root, async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(text(root)).toBe("ready")

    root.unmount()
  })
})

describe("update", () => {
  it("tracks signal reads from suspended attempts so a different promise can replace them", async () => {
    const log: Array<string> = []

    const first = deferred<string>()
    const second = deferred<string>()
    const promise = Signal(first.promise)

    const Content = () => {
      log.push("render")

      return <p>{use(use(promise))}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    act(() => {
      promise.write(second.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])

    await act(async () => {
      second.resolve("current")
      await second.promise
    })

    expect(screen.getByText("current")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render"])
  })

  it.each([
    {
      source: "props",
      selectProp: (selected: Signal<"ready" | "pending">) => use(selected),
      selectKey: (id: "ready" | "pending") => id,
    },
    {
      source: "signal",
      selectProp: () => "ready" as const,
      selectKey: (_id: "ready" | "pending", selected: Signal<"ready" | "pending">) => use(selected),
    },
  ])(
    "returns to cached content while a replacement remains pending: $source",
    async ({ selectProp, selectKey }) => {
      const log: Array<string> = []

      const ready = deferred<string>()
      const pending = deferred<string>()
      const cache = { ready: ready.promise, pending: pending.promise }
      const selected = Signal<keyof typeof cache>("ready")

      const Content = ({ id }: { id: keyof typeof cache }) => {
        const key = selectKey(id, selected)

        log.push(key)

        return <p>{use(cache[key])}</p>
      }

      const App = () => (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content id={selectProp(selected)} />
        </SuspenseBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["ready"])

      await act(async () => {
        ready.resolve("cached result")
        await ready.promise
      })

      const content = screen.getByText("cached result")

      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["ready", "ready"])

      act(() => {
        selected.write("pending")
      })

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(content).not.toBeInTheDocument()
      expect(log).toStrictEqual(["ready", "ready", "pending"])

      act(() => {
        selected.write("ready")
      })

      expect(screen.getByText("cached result")).toBe(content)
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["ready", "ready", "pending", "ready"])
    },
  )

  it.each([
    {
      source: "props",
      selectProp: (selected: Signal<"ready" | "pending">) => use(selected),
      selectKey: (id: "ready" | "pending") => id,
    },
    {
      source: "signal",
      selectProp: () => "pending" as const,
      selectKey: (_id: "ready" | "pending", selected: Signal<"ready" | "pending">) => use(selected),
    },
  ])(
    "replaces a pending attempt with an externally fulfilled result: $source",
    ({ selectProp, selectKey }) => {
      const log: Array<string> = []

      const ready = Object.freeze(
        Object.assign(Promise.resolve("cached result"), {
          status: "fulfilled",
          value: "cached result",
        }),
      )
      const pending = deferred<string>()
      const cache = { ready, pending: pending.promise }
      const selected = Signal<keyof typeof cache>("pending")

      const Content = ({ id }: { id: keyof typeof cache }) => {
        const key = selectKey(id, selected)

        log.push(key)

        return <p>{use(cache[key])}</p>
      }

      const App = () => (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content id={selectProp(selected)} />
        </SuspenseBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["pending"])

      act(() => {
        selected.write("ready")
      })

      expect(screen.getByText("cached result")).toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["pending", "ready"])
    },
  )

  it("retries suspended signal children when their value changes", () => {
    const value = deferred<string>()

    const Pending = () => <p>{use(value.promise)}</p>

    const source = Signal<Child>(<Pending />)

    const { act } = render(<SuspenseBoundary fallback={<p>loading</p>}>{source}</SuspenseBoundary>)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByText("cached")).not.toBeInTheDocument()

    act(() => {
      source.write(<p>cached</p>)
    })

    expect(screen.getByText("cached")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
  })
})

describe("errors", () => {
  it("ignores stale fulfillment while the replacement is still pending", async () => {
    const log: Array<string> = []

    const first = deferred<string>()
    const second = deferred<string>()
    const promise = Signal(first.promise)

    const Content = () => {
      log.push("render")

      return <p>{use(use(promise))}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    act(() => {
      promise.write(second.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])

    await act(async () => {
      first.resolve("stale")
      await first.promise
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])
  })

  it.each([
    {
      source: "props",
      selectProp: (selected: Signal<"ready" | "pending">) => use(selected),
      selectKey: (id: "ready" | "pending") => id,
    },
    {
      source: "signal",
      selectProp: () => "ready" as const,
      selectKey: (_id: "ready" | "pending", selected: Signal<"ready" | "pending">) => use(selected),
    },
  ])(
    "ignores stale fulfillment after returning to cached content: $source",
    async ({ selectProp, selectKey }) => {
      const log: Array<string> = []

      const ready = deferred<string>()
      const pending = deferred<string>()
      const cache = { ready: ready.promise, pending: pending.promise }
      const selected = Signal<keyof typeof cache>("ready")

      const Content = ({ id }: { id: keyof typeof cache }) => {
        const key = selectKey(id, selected)
        log.push("render")

        return <p>{use(cache[key])}</p>
      }

      const App = () => (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content id={selectProp(selected)} />
        </SuspenseBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["render"])

      await act(async () => {
        ready.resolve("cached")
        await ready.promise
      })

      expect(screen.getByText("cached")).toBeInTheDocument()
      expect(log).toStrictEqual(["render", "render"])

      act(() => {
        selected.write("pending")
      })

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["render", "render", "render"])

      act(() => {
        selected.write("ready")
      })

      expect(screen.getByText("cached")).toBeInTheDocument()
      expect(log).toStrictEqual(["render", "render", "render", "render"])

      await act(async () => {
        pending.resolve("stale")
        await pending.promise
      })

      expect(screen.getByText("cached")).toBeInTheDocument()
      expect(log).toStrictEqual(["render", "render", "render", "render"])
    },
  )

  it.each([
    {
      source: "props",
      selectProp: (selected: Signal<"ready" | "pending">) => use(selected),
      selectKey: (id: "ready" | "pending") => id,
    },
    {
      source: "signal",
      selectProp: () => "pending" as const,
      selectKey: (_id: "ready" | "pending", selected: Signal<"ready" | "pending">) => use(selected),
    },
  ])(
    "ignores stale rejection after switching to an externally fulfilled result: $source",
    async ({ selectProp, selectKey }) => {
      const log: Array<string> = []

      const ready = Object.freeze(
        Object.assign(Promise.resolve("cached"), {
          status: "fulfilled",
          value: "cached",
        }),
      )
      const pending = deferred<string>()
      const cache = { ready, pending: pending.promise }
      const selected = Signal<keyof typeof cache>("pending")

      const Content = ({ id }: { id: keyof typeof cache }) => {
        const key = selectKey(id, selected)
        log.push("render")

        return <p>{use(cache[key])}</p>
      }

      const App = () => (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content id={selectProp(selected)} />
        </SuspenseBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["render"])

      act(() => {
        selected.write("ready")
      })

      expect(screen.getByText("cached")).toBeInTheDocument()
      expect(log).toStrictEqual(["render", "render"])

      await act(async () => {
        pending.reject(new Error("stale rejection"))
        await pending.promise.catch(() => undefined)
      })

      expect(screen.getByText("cached")).toBeInTheDocument()
      expect(log).toStrictEqual(["render", "render"])
    },
  )

  it("ignores stale settlement after replacing a suspended signal child", async () => {
    const value = deferred<string>()

    const Pending = () => <p>{use(value.promise)}</p>

    const source = Signal<Child>(<Pending />)

    const { act } = render(<SuspenseBoundary fallback={<p>loading</p>}>{source}</SuspenseBoundary>)

    expect(screen.getByText("loading")).toBeInTheDocument()

    act(() => {
      source.write(<p>cached</p>)
    })

    expect(screen.getByText("cached")).toBeInTheDocument()

    await act(async () => {
      value.resolve("stale")
      await value.promise
    })

    expect(screen.getByText("cached")).toBeInTheDocument()
    expect(screen.queryByText("stale")).not.toBeInTheDocument()
  })
})

describe("unmount", () => {
  it.each([
    {
      outcome: "resolves",
      settle: (value: Deferred<string>) => value.resolve("late"),
    },
    {
      outcome: "rejects",
      settle: (value: Deferred<string>) => value.reject(new Error("late")),
    },
  ])("ignores a promise that $outcome after disposal", async ({ settle }) => {
    const log: Array<string> = []

    const value = deferred<string>()

    const Content = () => {
      log.push("render")

      return <p>{use(value.promise)}</p>
    }

    const { act, container, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    unmount()

    expect(container).toBeEmptyDOMElement()

    await act(async () => {
      settle(value)
      await value.promise.catch(() => undefined)
    })

    expect(container).toBeEmptyDOMElement()
    expect(log).toStrictEqual(["render"])
  })
})

describe("enclosing-boundary", () => {
  it("reveals nested content independently", async () => {
    const outer = deferred<string>()
    const inner = deferred<string>()

    const Content = ({ promise }: { promise: Promise<string> }) => <p>{use(promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>outer loading</p>}>
        <Content promise={outer.promise} />
        <SuspenseBoundary fallback={<p>inner loading</p>}>
          <Content promise={inner.promise} />
        </SuspenseBoundary>
      </SuspenseBoundary>,
    )

    expect(screen.getByText("outer loading")).toBeInTheDocument()
    expect(screen.queryByText("inner loading")).not.toBeInTheDocument()

    await act(async () => {
      outer.resolve("outer ready")
      await outer.promise
    })

    expect(screen.getByText("outer ready")).toBeInTheDocument()
    expect(screen.getByText("inner loading")).toBeInTheDocument()

    await act(async () => {
      inner.resolve("inner ready")
      await inner.promise
    })

    expect(screen.getByText("outer ready")).toBeInTheDocument()
    expect(screen.getByText("inner ready")).toBeInTheDocument()
  })
})

describe("independent-roots", () => {
  it("shares a promise across roots without coupling their lifecycles", async () => {
    const log: Array<string> = []

    const value = deferred<string>()

    const Content = ({ label }: { label: string }) => {
      const resolved = use(value.promise)

      useEffect(() => {
        log.push(`start:${label}`)

        return () => {
          log.push(`stop:${label}`)
        }
      }, [label])

      return <p>{resolved}</p>
    }

    const first = render(
      <SuspenseBoundary fallback={<p>first loading</p>}>
        <Content label="first" />
      </SuspenseBoundary>,
    )

    const second = render(
      <SuspenseBoundary fallback={<p>second loading</p>}>
        <Content label="second" />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("first loading")).toBeInTheDocument()
    expect(screen.getByText("second loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    first.unmount()

    await second.act(async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(first.container).toBeEmptyDOMElement()
    expect(within(second.container).getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start:second"])

    second.unmount()

    expect(log).toStrictEqual(["start:second", "stop:second"])
  })
})
