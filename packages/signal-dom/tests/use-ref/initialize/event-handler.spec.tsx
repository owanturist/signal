import { useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

it("rejects calls without executing the initializer", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()

  const Content = () => (
    <button
      type="button"
      onClick={() => {
        log.push("event")
        expect(() =>
          useRef(() => {
            log.push("initializer")
            return 1
          }),
        ).toThrow("useRef can only be called while a component renders")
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
