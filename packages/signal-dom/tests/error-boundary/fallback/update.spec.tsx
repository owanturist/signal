import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("updates fallback reads without retrying failed content through an enclosing boundary", () => {
  const log: Array<string> = []

  const label = Signal("failed")

  const Fallback = () => <p>{use(label)}</p>

  const Broken = () => {
    log.push("render")

    throw new Error("failed")
  }

  const App = () => (
    <ErrorBoundary fallback={<Fallback />}>
      <section>
        <Broken />
      </section>
    </ErrorBoundary>
  )

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <App />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["render"])

  act(() => {
    label.write("try again later")
  })

  expect(screen.getByText("try again later")).toBeInTheDocument()
  expect(log).toStrictEqual(["render"])
})
