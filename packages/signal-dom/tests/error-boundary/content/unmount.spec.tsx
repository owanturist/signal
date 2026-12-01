import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("clears the fallback when failed children are removed or replaced", () => {
  const log: Array<string> = []

  const mode = Signal<"broken" | "empty" | "ready">("broken")

  const Broken = () => {
    log.push("render")

    throw new Error("failed")
  }

  const Fallback = () => {
    useEffect(() => {
      log.push("start:fallback")

      return () => {
        log.push("stop:fallback")
      }
    }, [])

    return <p>failed</p>
  }

  const App = () => {
    const value = use(mode)

    return (
      <ErrorBoundary fallback={<Fallback />}>
        {value === "broken" ? <Broken /> : value === "ready" ? <h1>ready</h1> : null}
      </ErrorBoundary>
    )
  }

  const { act, container } = render(<App />)

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", "start:fallback"])

  act(() => {
    mode.write("empty")
  })

  expect(container).toBeEmptyDOMElement()
  expect(log).toStrictEqual(["render", "start:fallback", "stop:fallback"])

  act(() => {
    mode.write("broken")
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual([
    "render",
    "start:fallback",
    "stop:fallback",
    "render",
    "start:fallback",
  ])

  act(() => {
    mode.write("ready")
  })

  expect(screen.getByRole("heading", { name: "ready" })).toBeInTheDocument()
  expect(screen.queryByText("failed")).not.toBeInTheDocument()
  expect(log).toStrictEqual([
    "render",
    "start:fallback",
    "stop:fallback",
    "render",
    "start:fallback",
    "stop:fallback",
  ])
})
