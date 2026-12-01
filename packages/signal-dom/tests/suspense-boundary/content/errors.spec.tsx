import { Signal } from "@owanturist/signal"
import { type Child, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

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
