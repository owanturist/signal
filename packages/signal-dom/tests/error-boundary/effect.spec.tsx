import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("passes the first effect run's error to the fallback", async () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(() => {
        log.push("effect")

        throw new Error("effect failed")
      }, [])

      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={({ error }) => <p role="alert">{String(error)}</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect"])

    await act()

    expect(screen.getByRole("alert")).toHaveTextContent("Error: effect failed")
    expect(log).toStrictEqual(["effect"])
  })
})

describe("errors", () => {
  it("shows the fallback when a rerun throws", async () => {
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

    await act(() => {
      tick.write(1)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:0", "cleanup", "effect:1"])
  })

  it("shows the fallback when cleanup throws", async () => {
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

    await act(() => {
      tick.write(1)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:0", "cleanup"])
  })
})

describe("update", () => {
  it.each(["listener", "cleanup"])(
    "recovers after a %s failure when child props change",
    async (stage) => {
      const log: Array<string> = []

      const version = Signal(0)

      const Content = ({ value }: { value: number }) => {
        useEffect(() => {
          log.push(`start:${value}`)
          if (stage === "listener" && value === 1) {
            throw new Error("failed")
          }
          return () => {
            log.push(`stop:${value}`)
            if (stage === "cleanup" && value === 0) {
              throw new Error("failed")
            }
          }
        }, [value])
        return <p>{value}</p>
      }

      const App = () => (
        <ErrorBoundary fallback={<p>failed</p>}>
          <Content value={use(version)} />
        </ErrorBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText("0")).toBeInTheDocument()
      expect(log).toStrictEqual(["start:0"])

      await act(() => version.write(1))

      expect(screen.getByText("failed")).toBeInTheDocument()

      await act(() => version.write(2))

      expect(screen.getByText("2")).toBeInTheDocument()
      expect(log.at(-1)).toBe("start:2")
    },
  )
})

describe("unmount", () => {
  it("captures a cleanup failure during branch removal only once", async () => {
    const log: Array<string> = []

    const active = Signal(true)

    const Content = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
          throw new Error("failed")
        },
        [],
      )
      return <p>ready</p>
    }

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>{use(active) && <Content />}</ErrorBoundary>
    )

    const { act, unmount } = render(<App />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(() => active.write(false))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["cleanup"])

    unmount()

    expect(log).toStrictEqual(["cleanup"])
  })

  it("propagates root-unmount cleanup failures to the caller without repeating cleanup", () => {
    const log: Array<string> = []

    const failure = new Error("cleanup failed")

    const Content = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
          throw failure
        },
        [],
      )
      return <p>ready</p>
    }

    const { unmount } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    expect(unmount).toThrow(failure)
    expect(unmount).not.toThrow()
    expect(log).toStrictEqual(["cleanup"])
  })
})
