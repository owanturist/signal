import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("preserves an uncontrolled input's edits through renders", async () => {
  const user = userEvent.setup()
  const tick = Signal(0)

  const App = () => {
    use(tick)

    return <input aria-label="Message" />
  }

  const { act } = render(<App />)
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

  expect(input.value).toBe("")

  await user.type(input, "hello")

  expect(input.value).toBe("hello")

  act(() => {
    tick.write(1)
  })

  expect(screen.getByRole("textbox", { name: "Message" })).toBe(input)
  expect(input.value).toBe("hello")
})
