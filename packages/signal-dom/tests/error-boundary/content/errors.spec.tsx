import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("shows the fallback and cleans up committed effects", () => {
  const log: Array<string> = []

  const broken = Signal(false)

  const Content = () => {
    if (use(broken)) {
      throw new Error("render failed")
    }

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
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
  expect(log).toStrictEqual(["start"])

  act(() => {
    broken.write(true)
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["start", "stop"])
})
