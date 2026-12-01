import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("continues rendering before the action settles", async () => {
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const { act } = render(<App />)

  expect(screen.getByText("0")).toBeInTheDocument()

  await act(async () => {
    count.write(1)
    await Promise.resolve()

    expect(screen.getByText("1")).toBeInTheDocument()

    count.write(2)
  })

  expect(screen.getByText("2")).toBeInTheDocument()
})

it("keeps capturing errors for a pending action after an overlapping action completes", async () => {
  const failure = new Error("render failed")
  const count = Signal(0)
  const pending = deferred<void>()

  const App = () => {
    if (use(count) === 1) {
      throw failure
    }

    return <div>ready</div>
  }

  const { act } = render(<App />)

  expect(screen.getByText("ready")).toBeInTheDocument()

  const first = act(async () => undefined)
  const second = act(async () => {
    await pending.promise
    count.write(1)
  })

  await first
  pending.resolve()

  await expect(second).rejects.toBe(failure)
})
