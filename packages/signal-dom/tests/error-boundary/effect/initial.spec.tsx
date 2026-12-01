import { ErrorBoundary, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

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
