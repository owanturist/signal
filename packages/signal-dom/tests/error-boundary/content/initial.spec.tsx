import { Signal } from "@owanturist/signal"
import { ErrorBoundary, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("shows the fallback without committing sibling DOM, refs, or effects", ({ monitor }) => {
  const log: Array<string> = []

  const element = Signal<Element | null>(null)

  const Sibling = () => {
    useEffect(() => {
      log.push("start")
    }, [])

    return <p ref={element}>sibling</p>
  }

  const Broken = () => {
    throw new Error("render failed")
  }

  const { container } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <Sibling />
      <Broken />
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(container).not.toHaveTextContent("sibling")
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([])
})
