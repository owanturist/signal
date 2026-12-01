import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("skips a pending promise until the guarded content becomes active", async () => {
  const value = deferred<number>()
  const active = Signal(false)

  const Content = () => {
    if (!use(active)) {
      return <p>inactive</p>
    }

    return <p>{use(value.promise)}</p>
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("inactive")).toBeInTheDocument()

  act(() => {
    active.write(true)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()

  await act(async () => {
    value.resolve(2)
    await value.promise
  })

  expect(screen.getByText("2")).toBeInTheDocument()
})
