import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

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
        <button type="button" onClick={failing ? "invalid" : () => undefined}>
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
})
