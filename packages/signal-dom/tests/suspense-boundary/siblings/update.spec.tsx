import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("does not commit an earlier sibling's DOM changes when a later sibling suspends", async () => {
  const value = deferred<string>()
  const pending = deferred<string>()
  const promise = Signal(value.promise)
  const label = Signal("first")

  const Sibling = () => <p>{use(label)}</p>

  const Content = () => <p>{use(use(promise))}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Sibling />
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()

  await act(async () => {
    value.resolve("ready")
    await value.promise
  })

  const sibling = screen.getByText("first")

  expect(screen.getByText("ready")).toBeInTheDocument()

  act(() => {
    label.write("second")
    promise.write(pending.promise)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(sibling).toHaveTextContent("first")

  await act(async () => {
    pending.resolve("next")
    await pending.promise
  })

  expect(screen.getByText("second")).toBe(sibling)
  expect(screen.getByText("next")).toBeInTheDocument()
})
