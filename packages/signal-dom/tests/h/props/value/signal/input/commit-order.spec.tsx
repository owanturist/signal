import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../../../helpers"

it("writes native edits back without rendering the component", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const value = Signal("first")

  const App = () => {
    log.push("render")

    return (
      <input
        aria-label="Message"
        value={value}
        onInput={(event: Event) => value.write((event.currentTarget as HTMLInputElement).value)}
      />
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("first")
  expect(value.read(monitor)).toBe("first")
  expect(log).toStrictEqual(["render"])

  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

  await user.clear(input)
  await user.type(input, "edited")

  expect(value.read(monitor)).toBe("edited")
  expect(input.value).toBe("edited")
  expect(log).toStrictEqual(["render"])

  act(() => {
    value.write("second")
  })

  expect(input.value).toBe("second")
  expect(log).toStrictEqual(["render"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
})
