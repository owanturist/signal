import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("passes native input events and keeps uncontrolled values through renders", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const tick = Signal(0)
  const value = Signal("")

  const App = () => {
    use(tick)

    return (
      <input
        aria-label="Message"
        onInput={function (this: HTMLInputElement, event: Event) {
          expect(event.currentTarget).toBe(this)

          log.push(this.value)
          value.write(this.value)
        }}
      />
    )
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("")
  expect(value.read(monitor)).toBe("")
  expect(log).toStrictEqual([])

  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

  expect(input).toBeInstanceOf(HTMLInputElement)

  await user.type(input, "hello")
  act(() => {
    tick.write(1)
  })

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })).toBe(input)
  expect(input.value).toBe("hello")
  expect(value.read(monitor)).toBe("hello")
  expect(log).toStrictEqual(["h", "he", "hel", "hell", "hello"])

  unmount()
})
