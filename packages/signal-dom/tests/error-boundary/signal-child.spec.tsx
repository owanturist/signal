import { type ReadableSignal, Signal } from "@owanturist/signal"
import { ErrorBoundary, type Node } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("update", () => {
  it("replaces a failing nested inner signal without retaining its failed dependencies", async () => {
    const log: Array<string> = []

    const broken = Signal(true)
    const inner: ReadableSignal<Node> = {
      read(monitor) {
        log.push("inner")
        if (broken.read(monitor)) {
          throw new Error("inner failed")
        }
        return <p>old</p>
      },
    }
    const outer = Signal<Node>()

    outer.write(inner)

    const { act } = render(<ErrorBoundary fallback={<p>failed</p>}>{outer}</ErrorBoundary>)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])

    await act(() => outer.write(<p>replacement</p>))

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])

    await act(() => broken.write(false))

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])
  })

  it("recovers from a signal child's read error when its dependency changes", async () => {
    const value = Signal("ready")
    const source: ReadableSignal<Node> = {
      read(monitor) {
        const current = value.read(monitor)

        if (current === "broken") {
          throw new Error("read failed")
        }

        return <p>{current}</p>
      },
    }

    const { act } = render(<ErrorBoundary fallback={<p>failed</p>}>{source}</ErrorBoundary>)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()

    await act(() => {
      value.write("broken")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("ready")).not.toBeInTheDocument()

    await act(() => {
      value.write("recovered")
    })

    expect(screen.getByText("recovered")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
  })
})

describe("initial", () => {
  it("retries an initially failing read when its dependency changes", async () => {
    const log: Array<string> = []

    const state = Signal("broken")
    const source: ReadableSignal<Node> = {
      read(monitor) {
        const value = state.read(monitor)
        log.push(value)
        if (value === "broken") {
          throw new Error("read failed")
        }
        return <p>{value}</p>
      },
    }

    const { act } = render(<ErrorBoundary fallback={<p>failed</p>}>{source}</ErrorBoundary>)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["broken"])

    await act(() => state.write("ready"))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["broken", "ready"])
  })
})

describe("unmount", () => {
  it("disconnects a failed read's dependencies on unmount", async () => {
    const log: Array<number> = []

    const state = Signal(0)
    const source: ReadableSignal<Node> = {
      read(monitor) {
        log.push(state.read(monitor))
        throw new Error("failed")
      },
    }

    const { act, unmount } = render(
      <ErrorBoundary fallback={<p>failed</p>}>{source}</ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([0])

    unmount()
    await act(() => state.write(1))

    expect(log).toStrictEqual([0])
  })
})
