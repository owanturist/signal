import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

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
  it("cleans up committed hooks if a later sibling fails during DOM commit", () => {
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

    act(() => {
      broken.write(true)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])

    act(() => broken.write(false))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop", "start"])
  })
})
