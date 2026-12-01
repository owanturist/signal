import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("removes omitted attributes and resets reflected properties on the retained element", () => {
  const active = Signal(true)

  const App = () => (
    <button
      type="button"
      {...(use(active)
        ? {
            id: "send",
            title: "send",
            disabled: true,
          }
        : {})}
    >
      send
    </button>
  )

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).outerHTML).toBe(
    '<button type="button" id="send" title="send" disabled="">send</button>',
  )
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).disabled).toBe(true)

  const element = screen.getByRole<HTMLButtonElement>("button", { name: "send" })

  act(() => {
    active.write(false)
  })

  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" })).toBe(element)
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).hasAttribute("id")).toBe(
    false,
  )
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "send" }).hasAttribute("title"),
  ).toBe(false)
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).disabled).toBe(false)

  unmount()
})
