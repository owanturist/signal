import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("cleans fallback effects before starting revealed content effects", async () => {
    const log: Array<string> = []

    const value = deferred<string>()

    const Content = () => {
      const result = use(value.promise)

      useEffect(() => {
        log.push("start:content")
      }, [])

      return <p>{result}</p>
    }

    const Fallback = () => {
      useEffect(() => {
        log.push("start:fallback")

        return () => {
          log.push("stop:fallback")
        }
      }, [])

      return <p>loading</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<Fallback />}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["start:fallback"])

    await act(async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start:fallback", "stop:fallback", "start:content"])
  })
})

describe("errors", () => {
  it("delegates errors to the enclosing error boundary", () => {
    const value = deferred<string>()

    const Content = () => <p>{use(value.promise)}</p>

    const BrokenFallback = () => {
      throw new Error("fallback failed")
    }

    render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<BrokenFallback />}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
  })

  it("delegates an error from an updated fallback to the enclosing error boundary", async () => {
    const broken = Signal(false)
    const pending = deferred<string>()

    const Content = () => <p>{use(pending.promise)}</p>

    const Fallback = () => {
      if (use(broken)) {
        throw new Error("Fallback failed.")
      }

      return <p>loading</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<Fallback />}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() => broken.write(true))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
  })
})

describe("enclosing-boundary", () => {
  it("delegates suspension to the enclosing boundary", async () => {
    const content = deferred<string>()
    const fallback = deferred<string>()

    const Content = ({ promise }: { promise: Promise<string> }) => <p>{use(promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>outer loading</p>}>
        <SuspenseBoundary fallback={<Content promise={fallback.promise} />}>
          <Content promise={content.promise} />
        </SuspenseBoundary>
      </SuspenseBoundary>,
    )

    expect(screen.getByText("outer loading")).toBeInTheDocument()

    await act(async () => {
      fallback.resolve("inner loading")
      await fallback.promise
    })

    expect(screen.getByText("inner loading")).toBeInTheDocument()

    await act(async () => {
      content.resolve("ready")
      await content.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it("reveals ready content while an abandoned inner fallback is still pending", async () => {
    const content = deferred<string>()
    const fallback = deferred<string>()

    const Content = () => <p>{use(content.promise)}</p>

    const InnerFallback = () => <p>{use(fallback.promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>outer loading</p>}>
        <SuspenseBoundary fallback={<InnerFallback />}>
          <Content />
        </SuspenseBoundary>
      </SuspenseBoundary>,
    )

    expect(screen.getByText("outer loading")).toBeInTheDocument()

    await act(async () => {
      content.resolve("ready")
      await content.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(screen.queryByText("outer loading")).not.toBeInTheDocument()
  })

  it("ignores content settlement after an error replaces it with a pending fallback", async () => {
    const log: Array<string> = []

    const content = deferred<string>()
    const fallback = deferred<string>()

    const Content = () => <p>{use(content.promise)}</p>

    const BrokenSibling = () => {
      throw new Error("Sibling failed.")
    }

    const ErrorFallback = () => {
      log.push("error fallback")

      return <p>{use(fallback.promise)}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>outer loading</p>}>
        <ErrorBoundary fallback={<ErrorFallback />}>
          <SuspenseBoundary fallback={<p>inner loading</p>}>
            <Content />
          </SuspenseBoundary>
          <BrokenSibling />
        </ErrorBoundary>
      </SuspenseBoundary>,
    )

    expect(screen.getByText("outer loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["error fallback"])

    await act(async () => {
      content.resolve("ready")
      await content.promise
    })

    expect(screen.getByText("outer loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["error fallback"])
  })

  it("routes a fallback update that suspends without retrying its content", async () => {
    const log: Array<string> = []

    const delay = Signal(false)
    const content = deferred<string>()
    const fallback = deferred<string>()

    const Content = () => {
      log.push("content")
      return <p>{use(content.promise)}</p>
    }

    const InnerFallback = () => {
      if (use(delay)) {
        use(fallback.promise)
      }

      return <p>inner loading</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>outer loading</p>}>
        <SuspenseBoundary fallback={<InnerFallback />}>
          <Content />
        </SuspenseBoundary>
      </SuspenseBoundary>,
    )

    expect(screen.getByText("inner loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])

    await act(() => delay.write(true))

    expect(screen.getByText("outer loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])

    await act(async () => {
      fallback.resolve("ready")
      await fallback.promise
    })

    expect(screen.getByText("inner loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])
  })
})

describe("update", () => {
  it("reuses a prop-free fallback on parent-only updates", async () => {
    const log: Array<string> = []

    const tick = Signal(0)
    const pending = deferred<string>()

    const Content = () => <p>{use(pending.promise)}</p>

    const Fallback = () => {
      log.push("fallback")
      return <p>loading</p>
    }

    const App = () => (
      <div role="status">
        {use(tick)}
        <SuspenseBoundary fallback={<Fallback />}>
          <Content />
        </SuspenseBoundary>
      </div>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["fallback"])
    expect(screen.getByRole("status")).toHaveTextContent("0loading")

    await act(() => tick.write(1))

    expect(log).toStrictEqual(["fallback"])
    expect(screen.getByRole("status")).toHaveTextContent("1loading")
  })

  it("reveals content on promise settlement after a fallback signal update", async () => {
    const log: Array<string> = []

    const label = Signal("loading")
    const pending = deferred<string>()

    const Content = () => {
      log.push("content")
      return <p>{use(pending.promise)}</p>
    }

    const Fallback = () => <p>{use(label)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<Fallback />}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])

    await act(() => label.write("still loading"))

    expect(screen.getByText("still loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])

    await act(async () => {
      pending.resolve("ready")
      await pending.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["content", "content"])
  })

  it("updates a fallback prop without retrying unchanged pending content", async () => {
    const log: Array<string> = []

    const label = Signal("loading")
    const pending = deferred<string>()

    const Content = () => {
      log.push("content")
      return <p>{use(pending.promise)}</p>
    }

    const App = () => (
      <SuspenseBoundary fallback={<p>{use(label)}</p>}>
        <Content />
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])

    await act(() => label.write("still loading"))

    expect(screen.getByText("still loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])
  })
})

describe("unmount", () => {
  it("replaces a hidden fallback's lifecycle when its component type changes", async () => {
    const log: Array<string> = []

    const changed = Signal(false)
    const pending = deferred<string>()

    const First = () => {
      useEffect(() => {
        log.push("first:start")
        return () => {
          log.push("first:stop")
        }
      }, [])
      return <p>first loading</p>
    }

    const Second = () => {
      useEffect(() => {
        log.push("second:start")
        return () => {
          log.push("second:stop")
        }
      }, [])
      return <p>second loading</p>
    }

    const Content = () => <p>{use(pending.promise)}</p>

    const App = () => (
      <SuspenseBoundary fallback={use(changed) ? <Second /> : <First />}>
        <Content />
      </SuspenseBoundary>
    )

    const { act, unmount } = render(<App />)

    expect(screen.getByText("first loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:start"])

    await act(() => changed.write(true))

    expect(screen.getByText("second loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:start", "first:stop", "second:start"])

    unmount()

    expect(log).toStrictEqual(["first:start", "first:stop", "second:start", "second:stop"])
  })
})
