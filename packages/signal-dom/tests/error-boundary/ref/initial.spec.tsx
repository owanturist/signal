import { ErrorBoundary } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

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
