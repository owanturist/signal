import { type ReadableSignal, Signal } from "@owanturist/signal"
import {
  type Node,
  SuspenseBoundary,
  act,
  keyed,
  mount,
  use,
  useEffect,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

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
  it("replaces a suspended nested inner signal without waiting for the obsolete promise", async () => {
    const log: Array<string> = []

    const pending = deferred<string>()
    const inner: ReadableSignal<Node> = {
      read() {
        log.push("inner")
        return <Pending />
      },
    }
    const outer = Signal<Node>()
    outer.write(inner)

    const Pending = () => <p>{use(pending.promise)}</p>

    const { act } = render(<SuspenseBoundary fallback={<p>loading</p>}>{outer}</SuspenseBoundary>)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])

    await act(() => outer.write(<p>replacement</p>))

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])

    await act(async () => {
      pending.reject(new Error("obsolete"))
      await pending.promise.catch(() => undefined)
    })

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])
  })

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

    await act(() => {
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

      await act(() => {
        selected.write("pending")
      })

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(content).not.toBeInTheDocument()
      expect(log).toStrictEqual(["ready", "ready", "pending"])

      await act(() => {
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
    async ({ selectProp, selectKey }) => {
      const log: Array<string> = []

      const ready = Promise.resolve("cached result")
      Object.assign(ready, {
        status: "fulfilled",
        value: "cached result",
      })
      Object.freeze(ready)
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

      await act(() => {
        selected.write("ready")
      })

      expect(screen.getByText("cached result")).toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["pending", "ready"])
    },
  )

  it("retries suspended signal children when their value changes", async () => {
    const value = deferred<string>()

    const Pending = () => <p>{use(value.promise)}</p>

    const source = Signal(<Pending />)

    const { act } = render(<SuspenseBoundary fallback={<p>loading</p>}>{source}</SuspenseBoundary>)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByText("cached")).not.toBeInTheDocument()

    await act(() => {
      source.write(<p>cached</p>)
    })

    expect(screen.getByText("cached")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
  })
})

describe("errors", () => {
  it.each([
    { name: "fulfillment", settle: (value: Deferred<string>) => value.resolve("stale") },
    { name: "rejection", settle: (value: Deferred<string>) => value.reject(new Error("stale")) },
  ])("ignores stale $name while the replacement is still pending", async ({ settle }) => {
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

    await act(() => {
      promise.write(second.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])

    await act(async () => {
      settle(first)
      await first.promise.catch(() => undefined)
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

      await act(() => {
        selected.write("pending")
      })

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["render", "render", "render"])

      await act(() => {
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

      const ready = Promise.resolve("cached")
      Object.assign(ready, {
        status: "fulfilled",
        value: "cached",
      })
      Object.freeze(ready)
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

      await act(() => {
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

  it.each([
    { name: "fulfillment", settle: (value: Deferred<string>) => value.resolve("stale") },
    { name: "rejection", settle: (value: Deferred<string>) => value.reject(new Error("stale")) },
  ])("ignores stale $name after replacing a suspended signal child", async ({ settle }) => {
    const value = deferred<string>()

    const Pending = () => <p>{use(value.promise)}</p>

    const source = Signal(<Pending />)

    const { act } = render(<SuspenseBoundary fallback={<p>loading</p>}>{source}</SuspenseBoundary>)

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() => {
      source.write(<p>cached</p>)
    })

    expect(screen.getByText("cached")).toBeInTheDocument()

    await act(async () => {
      settle(value)
      await value.promise.catch(() => undefined)
    })

    expect(screen.getByText("cached")).toBeInTheDocument()
    expect(screen.queryByText("stale")).not.toBeInTheDocument()
  })
})

describe("unmount", () => {
  it.each([
    { name: "fulfillment", settle: (value: Deferred<string>) => value.resolve("obsolete") },
    { name: "rejection", settle: (value: Deferred<string>) => value.reject(new Error("obsolete")) },
  ])(
    "ignores $name after replacing a suspended subtree inside a retained boundary",
    async ({ settle }) => {
      const log: Array<string> = []

      const pending = deferred<string>()
      const active = Signal(true)

      const Content = () => {
        log.push("render")
        return <p>{use(pending.promise)}</p>
      }

      const App = () => (
        <SuspenseBoundary fallback={<p>loading</p>}>
          {use(active) ? <Content /> : <p>replacement</p>}
        </SuspenseBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["render"])

      await act(() => active.write(false))

      expect(screen.getByText("replacement")).toBeInTheDocument()

      await act(async () => {
        settle(pending)
        await pending.promise.catch(() => undefined)
      })

      expect(screen.getByText("replacement")).toBeInTheDocument()
      expect(log).toStrictEqual(["render"])
    },
  )

  it.each([
    { name: "fulfillment", settle: (value: Deferred<string>) => value.resolve("obsolete") },
    { name: "rejection", settle: (value: Deferred<string>) => value.reject(new Error("obsolete")) },
  ])("ignores $name after the pending boundary is removed from a live root", async ({ settle }) => {
    const log: Array<string> = []

    const pending = deferred<string>()
    const active = Signal(true)

    const Content = () => {
      log.push("render")
      return <p>{use(pending.promise)}</p>
    }

    const App = () =>
      use(active) ? (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      ) : (
        <p>replacement</p>
      )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    await act(() => active.write(false))

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    await act(async () => {
      settle(pending)
      await pending.promise.catch(() => undefined)
    })

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])
  })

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
    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start:second"])

    second.unmount()

    expect(log).toStrictEqual(["start:second", "stop:second"])
  })
})

describe("changed-key", () => {
  it("disposes retained content and ignores the replaced boundary's pending promise", async () => {
    const log: Array<string> = []

    const key = Signal("first")
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })

    const pending = deferred<string>()
    const value = Signal(ready)

    const Content = () => {
      const name = use(key)
      useEffect(() => {
        log.push(`${name}:start`)
        return () => {
          log.push(`${name}:stop`)
        }
      }, [name])
      return <p>{use(use(value))}</p>
    }

    const App = () =>
      keyed(use(key), () => (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      ))

    const { act } = render(<App />)

    const original = screen.getByText("ready")
    expect(original).toBeInTheDocument()
    expect(log).toStrictEqual(["first:start"])

    await act(() => value.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:start"])

    await act(() => {
      key.write("second")
      value.write(ready)
    })

    expect(screen.getByText("ready")).not.toBe(original)
    expect(log).toStrictEqual(["first:start", "first:stop", "second:start"])

    await act(async () => {
      pending.resolve("obsolete")
      await pending.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:start", "first:stop", "second:start"])
  })
})
