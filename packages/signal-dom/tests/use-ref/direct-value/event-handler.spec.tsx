import { useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

it("rejects calls outside component rendering", async () => {
  const log: Array<unknown> = []

  const user = userEvent.setup()
  const App = () => (
    <button
      type="button"
      onClick={() => {
        try {
          useRef(1)
        } catch (error) {
          log.push(error)
        }
      }}
    >
      click me
    </button>
  )

  const { unmount } = render(<App />)

  expect(log).toStrictEqual([])

  await user.click(screen.getByRole("button", { name: "click me" }))

  expect(log).toStrictEqual([new Error("useRef can only be called while a component renders")])

  unmount()
})
