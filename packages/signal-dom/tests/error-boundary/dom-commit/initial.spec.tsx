import { Signal } from "@owanturist/signal"
import { ErrorBoundary, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("shows the fallback and discards queued refs and effects", ({ monitor }) => {
  const log: Array<string> = []

  const element = Signal<Element | null>(null)

  const Content = () => {
    useEffect(() => {
      log.push("start")
    }, [])

    return (
      <div>
        <p ref={element}>ready</p>
        <button type="button" onClick="invalid">
          broken
        </button>
      </div>
    )
  }

  render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <Content />
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([])
})
