import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("returns the promise without unwrapping or instrumenting it", async () => {
  const log: Array<unknown> = []

  const promise = new Promise<string>(() => undefined)
  const source = Signal(promise)
  const user = userEvent.setup()

  const Content = () => (
    <button
      type="button"
      onClick={() => {
        log.push(use((monitor) => source.read(monitor)))
      }}
    >
      read promise
    </button>
  )

  render(<Content />)

  expect(log).toStrictEqual([])

  await user.click(screen.getByRole("button", { name: "read promise" }))

  expect(log).toStrictEqual([promise])
  expect(promise).not.toHaveProperty("status")
  expect(promise).not.toHaveProperty("value")
  expect(promise).not.toHaveProperty("reason")
})
