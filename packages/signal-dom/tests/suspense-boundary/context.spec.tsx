import { Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  SuspenseBoundary,
  createContext,
  use,
  useEffect,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("keeps a pending content provider out of the fallback's environment", async () => {
    const Value = createContext<string>()
    const pending = deferred<string>()

    const Content = () => (
      <p>
        {use(pending.promise)}:{use(Value)}
      </p>
    )

    const Fallback = () => <div role="status">loading:{use(Value)}</div>

    const { act } = render(
      <Value value="outer">
        <SuspenseBoundary fallback={<Fallback />}>
          <Value value="inner">
            <Content />
          </Value>
        </SuspenseBoundary>
      </Value>,
    )

    expect(screen.getByRole("status")).toHaveTextContent("loading:outer")
    expect(screen.queryByRole("paragraph")).not.toBeInTheDocument()

    await act(async () => {
      pending.resolve("ready")
      await pending.promise
    })

    expect(screen.getByRole("paragraph")).toHaveTextContent("ready:inner")
  })
})

describe("update", () => {
  it("discards a staged provider value when a consumer below a prop-free wrapper suspends", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("ready")
    const pending = deferred<string>()

    const Content = () => {
      useEffect(() => {
        log.push(use(Value))
      }, [])

      const label = use(Value)
      return <p>{label === "ready" ? label : use(pending.promise)}</p>
    }

    const Wrapper = () => <Content />

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Value value={use(value)}>
          <Wrapper />
        </Value>
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])

    await act(() => value.write("pending"))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])
  })

  it("retries still-pending content once for a new provider value", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const pending = deferred<string>()

    const Content = () => {
      log.push(use(Value))
      return <p>{use(pending.promise)}</p>
    }

    const App = () => (
      <Value value={use(value)}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    await act(() => value.write("second"))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second"])

    await act(() => value.write("third"))

    expect(log).toStrictEqual(["first", "second", "third"])
  })

  it("preserves committed provider values while a replacement attempt is suspended", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const pending = deferred<string>()
    const promise = Signal(ready)
    const value = Signal("first")
    const tick = Signal(0)

    const Content = () => {
      useEffect(() => {
        log.push(`${use(Value)}:${use(tick)}`)
      }, [])
      return (
        <p>
          {use(Value)}:{use(use(promise))}
        </p>
      )
    }

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Value value={use(value)}>
          <Content />
        </Value>
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("first:ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:0"])

    await act(() => {
      value.write("second")
      promise.write(pending.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:0"])

    await act(() => tick.write(1))

    expect(log).toStrictEqual(["first:0", "first:1"])

    await act(async () => {
      pending.resolve("updated")
      await pending.promise
    })

    expect(screen.getByText("second:updated")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:0", "first:1", "second:1"])
  })

  it("reruns a hidden effect when its enclosing provider updates", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const pending = deferred<string>()
    const promise = Signal(ready)
    const value = Signal("first")
    const tick = Signal(0)

    const Content = () => {
      useEffect(() => {
        log.push(`${use(Value)}:${use(tick)}`)
      }, [])
      return (
        <p>
          {use(Value)}:{use(use(promise))}
        </p>
      )
    }

    const App = () => (
      <Value value={use(value)}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.getByText("first:ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:0"])

    await act(() => {
      value.write("second")
      promise.write(pending.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:0", "second:0"])

    await act(() => tick.write(1))

    expect(log).toStrictEqual(["first:0", "second:0", "second:1"])

    await act(async () => {
      pending.resolve("updated")
      await pending.promise
    })

    expect(screen.getByText("second:updated")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:0", "second:0", "second:1"])
  })

  it("retries a suspended context consumer with a newly supplied cached promise", async () => {
    const Value = createContext<Promise<string>>()
    const pending = deferred<string>()
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const promise = Signal(pending.promise)

    const Content = () => <p>{use(use(Value))}</p>

    const App = () => (
      <Value value={use(promise)}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() => promise.write(ready))

    expect(screen.getByText("ready")).toBeInTheDocument()
  })
})

describe("enclosing-boundary", () => {
  it("retries pending content with a provider value staged by enclosing suspense", async () => {
    const Value = createContext<string>()
    const value = Signal("first")
    const content = deferred<string>()
    const fallback = deferred<string>()

    const Content = () => {
      if (use(Value) === "first") {
        return <p>{use(content.promise)}</p>
      }

      return <p>ready</p>
    }

    const Fallback = () => {
      if (use(Value) === "second") {
        return <p>{use(fallback.promise)}</p>
      }

      return <p>inner loading</p>
    }

    const App = () => (
      <SuspenseBoundary fallback={<p>outer loading</p>}>
        <Value value={use(value)}>
          <SuspenseBoundary fallback={<Fallback />}>
            <Content />
          </SuspenseBoundary>
        </Value>
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("inner loading")).toBeInTheDocument()

    await act(() => value.write("second"))

    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it("restores each fallback's enclosing provider through nested suspension", async () => {
    const Value = createContext<string>()
    const outer = deferred<string>()
    const inner = deferred<string>()

    const Content = () => (
      <p>
        {use(Value)}:{use(inner.promise)}
      </p>
    )

    const InnerFallback = () => (
      <p>
        {use(Value)}:{use(outer.promise)}
      </p>
    )

    const OuterFallback = () => <p>loading:{use(Value)}</p>

    const { act } = render(
      <Value value="outer">
        <SuspenseBoundary fallback={<OuterFallback />}>
          <Value value="inner">
            <SuspenseBoundary fallback={<InnerFallback />}>
              <Content />
            </SuspenseBoundary>
          </Value>
        </SuspenseBoundary>
      </Value>,
    )

    expect(screen.getByText("loading:outer")).toBeInTheDocument()

    await act(async () => {
      outer.resolve("waiting")
      await outer.promise
    })

    expect(screen.getByText("inner:waiting")).toBeInTheDocument()

    await act(async () => {
      inner.resolve("ready")
      await inner.promise
    })

    expect(screen.getByText("inner:ready")).toBeInTheDocument()
  })
})

describe("errors", () => {
  it("restores the enclosing provider after a pending inner consumer rejects", async () => {
    const Value = createContext<string>()
    const pending = deferred<string>()

    const Content = () => (
      <p>
        {use(Value)}:{use(pending.promise)}
      </p>
    )

    const Loading = () => <p>loading:{use(Value)}</p>

    const Failed = () => <p>failed:{use(Value)}</p>

    const { act } = render(
      <Value value="outer">
        <ErrorBoundary fallback={<Failed />}>
          <SuspenseBoundary fallback={<Loading />}>
            <Value value="inner">
              <Content />
            </Value>
          </SuspenseBoundary>
        </ErrorBoundary>
      </Value>,
    )

    expect(screen.getByText("loading:outer")).toBeInTheDocument()

    await act(async () => {
      pending.reject(new Error("failed"))
      await pending.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed:outer")).toBeInTheDocument()
  })
})
