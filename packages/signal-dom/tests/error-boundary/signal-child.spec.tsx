import { type ReadableSignal, Signal } from "@owanturist/signal"
import { type Child, ErrorBoundary } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("update", () => {
  it("replaces a failing nested inner signal without retaining its failed dependencies", () => {
    const log: Array<string> = []

    const broken = Signal(true)
    const inner: ReadableSignal<Child> = {
      read(monitor) {
        log.push("inner")
        if (broken.read(monitor)) {
          throw new Error("inner failed")
        }
        return <p>old</p>
      },
    }
    const outer = Signal<Child>()

    outer.write(inner)

    const { act } = render(<ErrorBoundary fallback={<p>failed</p>}>{outer}</ErrorBoundary>)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])

    act(() => outer.write(<p>replacement</p>))

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])

    act(() => broken.write(false))

    expect(screen.getByText("replacement")).toBeInTheDocument()
    expect(log).toStrictEqual(["inner"])
  })

  it("recovers from a signal child's read error when its dependency changes", () => {
    const value = Signal("ready")
    const source: ReadableSignal<Child> = {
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

    act(() => {
      value.write("broken")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("ready")).not.toBeInTheDocument()

    act(() => {
      value.write("recovered")
    })

    expect(screen.getByText("recovered")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
  })
})

describe("initial", () => {
  it("retries an initially failing read when its dependency changes", () => {
    const log: Array<string> = []

    const state = Signal("broken")
    const source: ReadableSignal<Child> = {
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

    act(() => state.write("ready"))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["broken", "ready"])
  })
})

describe("unmount", () => {
  it("disconnects a failed read's dependencies on unmount", () => {
    const log: Array<number> = []

    const state = Signal(0)
    const source: ReadableSignal<Child> = {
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
    act(() => state.write(1))

    expect(log).toStrictEqual([0])
  })
})
