import { type ReadableSignal, Signal } from "@owanturist/signal"
import { type Child, ErrorBoundary } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("update", () => {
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
