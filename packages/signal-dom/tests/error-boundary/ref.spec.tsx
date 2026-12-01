import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it.each([
    { kind: "signal", create: (write: (value: Element | null) => void) => ({ write }) },
    { kind: "callback", create: (write: (value: Element | null) => void) => write },
  ])("shows the fallback when a queued $kind ref assignment throws", ({ create }) => {
    const log: Array<string> = []

    const failure = new Error("ref failed")
    const element = create((value) => {
      if (value !== null) {
        throw failure
      }
    })

    const Fallback = () => {
      log.push("fallback")

      return <p>failed</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<Fallback />}>
        <p ref={element}>ready</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    act(() => undefined)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["fallback"])
  })
})

describe("errors", () => {
  it.each([
    { kind: "signal", create: (write: (value: Element | null) => void) => ({ write }) },
    { kind: "callback", create: (write: (value: Element | null) => void) => write },
  ])("shows the fallback when a $kind ref throws on detach", ({ create }) => {
    const log: Array<Element | null> = []

    const active = Signal(true)
    const ref = create((element) => {
      log.push(element)

      if (element === null) {
        throw new Error("detach failed")
      }
    })

    const Content = () => use(active) && <p ref={ref}>ready</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    const element = screen.getByText("ready")

    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual([element])

    act(() => {
      active.write(false)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("ready")).not.toBeInTheDocument()
    expect(log).toStrictEqual([element, null])
  })
})
