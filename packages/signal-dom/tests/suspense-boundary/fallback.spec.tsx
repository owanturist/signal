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
})

describe("update", () => {
  it("reveals content after reactive fallback text updates", async () => {
    const label = Signal("first loading")
    const pending = deferred<string>()

    const Content = () => <p>{use(pending.promise)}</p>

    const Fallback = () => <p>{use(label)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<Fallback />}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("first loading")).toBeInTheDocument()

    act(() => label.write("second loading"))

    expect(screen.getByText("second loading")).toBeInTheDocument()

    await act(async () => {
      pending.resolve("ready")
      await pending.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(screen.queryByText("second loading")).not.toBeInTheDocument()
  })
})
