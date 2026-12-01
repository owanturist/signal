import { useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

it("rejects calls outside component rendering", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()

  const Content = () => (
    <button
      type="button"
      onClick={() => {
        log.push("event")
        expect(() => useEffect(() => undefined, [])).toThrow(
          "useEffect can only be called while a component renders",
        )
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
