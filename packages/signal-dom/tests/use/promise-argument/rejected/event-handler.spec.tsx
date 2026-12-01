import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("rejects promise access outside component rendering", async () => {
  const log: Array<string> = []

  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: new Error("request failed"),
  })

  const user = userEvent.setup()

  const Content = () => (
    <button
      type="button"
      onClick={() => {
        log.push("event")
        expect(() => use(promise)).toThrow("use can only be called while a component renders")
      }}
    >
      Read
    </button>
  )

  render(<Content />)

  expect(log).toStrictEqual([])

  await user.click(screen.getByRole("button", { name: "Read" }))

  expect(log).toStrictEqual(["event"])
})
