import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("shows the fallback when the first run throws", () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(() => {
        log.push("effect")

        throw new Error("effect failed")
      }, [])

      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect"])

    act(() => undefined)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect"])
  })
})

describe("errors", () => {
  it("shows the fallback when a rerun throws", () => {
    const log: Array<string> = []

    const tick = Signal(0)

    const Content = () => {
      useEffect(() => {
        const value = use(tick)

        log.push(`effect:${value}`)

        if (value > 0) {
          throw new Error("effect failed")
        }

        return () => {
          log.push("cleanup")
        }
      }, [])

      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:0"])

    act(() => {
      tick.write(1)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:0", "cleanup", "effect:1"])
  })

  it("shows the fallback when cleanup throws", () => {
    const log: Array<string> = []

    const tick = Signal(0)

    const Content = () => {
      useEffect(() => {
        const value = use(tick)

        log.push(`effect:${value}`)

        return () => {
          log.push("cleanup")

          throw new Error("cleanup failed")
        }
      }, [])

      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:0"])

    act(() => {
      tick.write(1)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:0", "cleanup"])
  })
})
