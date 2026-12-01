import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("reveals nested content independently", async () => {
  const outer = deferred<string>()
  const inner = deferred<string>()

  const Content = ({ promise }: { promise: Promise<string> }) => <p>{use(promise)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>outer loading</p>}>
      <Content promise={outer.promise} />
      <SuspenseBoundary fallback={<p>inner loading</p>}>
        <Content promise={inner.promise} />
      </SuspenseBoundary>
    </SuspenseBoundary>,
  )

  expect(screen.getByText("outer loading")).toBeInTheDocument()
  expect(screen.queryByText("inner loading")).not.toBeInTheDocument()

  await act(async () => {
    outer.resolve("outer ready")
    await outer.promise
  })

  expect(screen.getByText("outer ready")).toBeInTheDocument()
  expect(screen.getByText("inner loading")).toBeInTheDocument()

  await act(async () => {
    inner.resolve("inner ready")
    await inner.promise
  })

  expect(screen.getByText("outer ready")).toBeInTheDocument()
  expect(screen.getByText("inner ready")).toBeInTheDocument()
})
