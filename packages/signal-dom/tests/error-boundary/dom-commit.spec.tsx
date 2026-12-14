import { type Monitor, Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("passes the commit error to the fallback and discards queued refs and effects", ({
    monitor,
  }) => {
    const log: Array<string> = []

    const element = Signal<Element | null>(null)

    const Content = () => {
      useEffect(() => {
        log.push("start")
      }, [])

      return (
        <div>
          <p ref={element}>ready</p>
          <button
            type="button"
            // @ts-expect-error An invalid listener deliberately triggers a DOM commit failure.
            onClick="invalid"
          >
            broken
          </button>
        </div>
      )
    }

    render(
      <ErrorBoundary fallback={({ error }) => <p role="alert">{String(error)}</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("alert")).toHaveTextContent(
      'TypeError: The "onClick" prop must be a function, null, or undefined.',
    )
    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([])
  })
})

describe("update", () => {
  it("cleans up committed hooks if a later sibling fails during DOM commit", async () => {
    const log: Array<string> = []

    const broken = Signal(false)

    const Content = ({ active }: { active: boolean }) => {
      if (active) {
        useEffect(() => {
          log.push("start")

          return () => {
            log.push("stop")
          }
        }, [])
      }

      return <p>ready</p>
    }

    const App = () => {
      const failing = use(broken)

      return (
        <ErrorBoundary fallback={<p>failed</p>}>
          <Content active={!failing} />
          <button
            type="button"
            // @ts-expect-error An invalid listener deliberately triggers a DOM commit failure.
            onClick={failing ? "invalid" : () => undefined}
          >
            action
          </button>
        </ErrorBoundary>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])

    await act(() => {
      broken.write(true)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])

    await act(() => broken.write(false))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop", "start"])
  })
})

describe("enclosing-boundary", () => {
  it("shows the enclosing suspense fallback until commit error recovery can render", async () => {
    const pending = deferred<string>()

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <ErrorBoundary fallback={() => <p role="alert">{use(pending.promise)}</p>}>
          <button
            type="button"
            // @ts-expect-error An invalid listener deliberately triggers a DOM commit failure.
            onClick="invalid"
          >
            action
          </button>
        </ErrorBoundary>
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()

    await act(async () => {
      pending.resolve("recovered")
      await pending.promise
    })

    expect(screen.getByRole("alert")).toHaveTextContent("recovered")
  })

  it("preserves committed DOM, refs, and effects until suspended recovery can commit", async ({
    monitor,
  }) => {
    const log: Array<string> = []

    const broken = Signal(false)
    const pending = deferred<string>()
    const element = Signal<HTMLParagraphElement | null>(null)
    const attempted = Signal<HTMLSpanElement | null>(null)

    const Content = ({ failing }: { failing: boolean }) => {
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])

      return (
        <>
          <p ref={element} title={failing ? "new title" : "old title"}>
            {failing ? "new text" : "old text"}
          </p>
          {failing && <span ref={attempted}>speculative</span>}
        </>
      )
    }

    const App = () => {
      const failing = use(broken)

      return (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <ErrorBoundary fallback={() => <p role="alert">{use(pending.promise)}</p>}>
            <Content failing={failing} />
            <button
              type="button"
              // @ts-expect-error An invalid listener deliberately triggers a DOM commit failure.
              onClick={failing ? "invalid" : undefined}
            >
              action
            </button>
          </ErrorBoundary>
        </SuspenseBoundary>
      )
    }

    const { act } = render(<App />)
    const content = screen.getByText("old text")

    expect(element.read(monitor)).toBe(content)
    expect(content).toHaveAttribute("title", "old title")
    expect(attempted.read(monitor)).toBeNull()
    expect(log).toStrictEqual(["start"])

    await act(() => broken.write(true))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(content).not.toBeInTheDocument()
    expect(content).toHaveTextContent("old text")
    expect(content).toHaveAttribute("title", "old title")
    expect(element.read(monitor)).toBe(content)
    expect(attempted.read(monitor)).toBeNull()
    expect(log).toStrictEqual(["start"])

    await act(async () => {
      pending.resolve("recovered")
      await pending.promise
    })

    expect(screen.getByRole("alert")).toHaveTextContent("recovered")
    expect(content).not.toBeInTheDocument()
    expect(element.read(monitor)).toBeNull()
    expect(attempted.read(monitor)).toBeNull()
    expect(log).toStrictEqual(["start", "stop"])
  })

  it("retries a failed binding before the error fallback promise settles", async () => {
    const bind = Signal(false)
    const title = Signal("failed")
    const pending = deferred<string>()
    const binding = {
      read(monitor: Monitor) {
        const value = title.read(monitor)

        if (value === "failed") {
          throw new Error(value)
        }

        return value
      },
    }

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <ErrorBoundary fallback={() => <p>{use(pending.promise)}</p>}>
          <button type="button" title={use(bind) ? binding : "initial"}>
            action
          </button>
        </ErrorBoundary>
      </SuspenseBoundary>
    )

    const { act } = render(<App />)
    const button = screen.getByRole("button", { name: "action" })

    expect(button).toHaveAttribute("title", "initial")

    await act(() => bind.write(true))

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() => title.write("ready"))

    expect(screen.getByRole("button", { name: "action" })).toBe(button)
    expect(button).toHaveAttribute("title", "ready")
  })

  it("restores the previously checked radio when commit recovery suspends", async () => {
    const broken = Signal(false)
    const pending = deferred<string>()

    const App = () => {
      const failing = use(broken)

      return (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <ErrorBoundary fallback={() => <p>{use(pending.promise)}</p>}>
            <form>
              <input aria-label="First choice" name="choice" type="radio" defaultChecked={true} />
              <input aria-label="Second choice" name="choice" type="radio" checked={failing} />
              <button
                type="button"
                // @ts-expect-error An invalid listener deliberately triggers a DOM commit failure.
                onClick={failing ? "invalid" : undefined}
              >
                action
              </button>
            </form>
          </ErrorBoundary>
        </SuspenseBoundary>
      )
    }

    const { act } = render(<App />)
    const first = screen.getByRole("radio", { name: "First choice" })
    const second = screen.getByRole("radio", { name: "Second choice" })

    expect(first).toBeChecked()
    expect(second).not.toBeChecked()

    await act(() => broken.write(true))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(first).toBeChecked()
    expect(second).not.toBeChecked()
  })
})
