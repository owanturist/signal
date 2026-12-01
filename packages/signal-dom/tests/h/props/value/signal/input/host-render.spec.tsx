import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../../../helpers"

it("restores native edits without writing back to the signal", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const value = Signal("hello")
  const tick = Signal(0)
  const ref = Signal<HTMLInputElement | null>(null)

  const App = () => {
    use(tick)
    log.push("render")

    return (
      <section aria-label="Preview">
        <input aria-label="Message" value={value} ref={ref} />
      </section>
    )
  }

  const { act, unmount } = render(<App />)
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

  expect(input.value).toBe("hello")
  expect(value.read(monitor)).toBe("hello")
  expect(ref.read(monitor)).toBe(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }))
  expect(log).toStrictEqual(["render"])

  await user.clear(input)
  await user.type(input, "edited")

  expect(input).toHaveValue("edited")

  expect(value.read(monitor)).toBe("hello")

  act(() => {
    tick.write(1)
  })

  expect(input.value).toBe("hello")
  expect(log).toStrictEqual(["render", "render"])

  act(() => {
    value.write("updated")
  })

  expect(input.value).toBe("updated")
  expect(log).toStrictEqual(["render", "render"])

  unmount()

  expect(ref.read(monitor)).toBeNull()
})
