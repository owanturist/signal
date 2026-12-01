import { type ReadableSignal, Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("update", () => {
  it("recovers from a binding error in suspense-hidden content after replacing child inputs", () => {
    const log: Array<string> = []

    const pending = deferred<string>()
    const ready = Object.assign(Promise.resolve("ready"), { status: "fulfilled", value: "ready" })
    const promise = Signal<Promise<string>>(ready)
    const title = Signal<unknown>("first")
    const revision = Signal(0)

    const Content = ({ version }: { version: number }) => {
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])
      return (
        <p title={title}>
          {version}:{use(use(promise))}
        </p>
      )
    }

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content version={use(revision)} />
        </SuspenseBoundary>
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("0:ready")).toHaveAttribute("title", "first")
    expect(log).toStrictEqual(["start"])

    act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()

    act(() =>
      title.write({
        toString() {
          throw new Error("hidden binding failed")
        },
      }),
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])

    act(() => {
      title.write("corrected")
      promise.write(ready)
      revision.write(1)
    })

    expect(screen.getByText("1:ready")).toHaveAttribute("title", "corrected")
    expect(log).toStrictEqual(["start", "stop", "start"])
  })

  it.each([
    { stage: "initial", initial: "broken", expected: "failed" },
    { stage: "update", initial: "ready", expected: "0" },
  ])(
    "retries a custom read failure during $stage when corrected child props arrive",
    ({ initial, expected }) => {
      const log: Array<string> = []

      const state = Signal(initial)
      const revision = Signal(0)
      const title: ReadableSignal<string> = {
        read(monitor) {
          const value = state.read(monitor)
          log.push(value)
          if (value === "broken") {
            throw new Error("read failed")
          }
          return value
        },
      }

      const Content = ({ version }: { version: number }) => (
        <button type="button" title={title}>
          {version}
        </button>
      )

      const App = () => (
        <ErrorBoundary fallback={<p>failed</p>}>
          <Content version={use(revision)} />
        </ErrorBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText(expected)).toBeInTheDocument()
      expect(log).toStrictEqual([initial])

      act(() => state.write("broken"))

      expect(screen.getByText("failed")).toBeInTheDocument()

      act(() => {
        state.write("corrected")
        revision.write(1)
      })

      expect(screen.getByRole("button", { name: "1" })).toHaveAttribute("title", "corrected")
    },
  )

  it("recovers a failed binding after corrected child props arrive", () => {
    const revision = Signal(0)
    const title = Signal<unknown>("ready")

    const Content = ({ version }: { version: number }) => (
      <button type="button" title={title}>
        {version}
      </button>
    )

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content version={use(revision)} />
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("button", { name: "0" })).toHaveAttribute("title", "ready")

    act(() =>
      title.write({
        toString() {
          throw new Error("failed")
        },
      }),
    )

    expect(screen.getByText("failed")).toBeInTheDocument()

    act(() => {
      title.write("corrected")
      revision.write(1)
    })

    expect(screen.getByRole("button", { name: "1" })).toHaveAttribute("title", "corrected")
  })

  it("shows the fallback when a bound property read fails", () => {
    const log: Array<string> = []

    const title = Signal<unknown>("ready")

    const Content = () => {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return (
        <button type="button" title={title}>
          action
        </button>
      )
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["start"])

    act(() => {
      title.write({
        toString() {
          throw new Error("property failed")
        },
      })
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])
  })
})

describe("initial", () => {
  it("discards speculative refs and effects when a binding read fails initially", ({ monitor }) => {
    const log: Array<string> = []

    const element = Signal<Element | null>(null)
    const title: ReadableSignal<string> = {
      read() {
        throw new Error("read failed")
      },
    }

    const Content = () => {
      useEffect(() => {
        log.push("effect")
      }, [])
      return (
        <button type="button" title={title} ref={element}>
          action
        </button>
      )
    }

    render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([])
  })
})
