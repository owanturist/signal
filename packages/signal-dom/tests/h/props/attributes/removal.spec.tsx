import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("updates and removes attributes and reflected properties", () => {
  const active = Signal(true)

  const App = () => (
    <button
      type="button"
      {...(use(active)
        ? {
            id: "send",
            className: "primary",
            title: "send",
            disabled: true,
            "aria-hidden": false,
            "data-ready": true,
          }
        : { class: "secondary", "aria-hidden": true, "data-ready": false })}
    >
      send
    </button>
  )

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).outerHTML).toBe(
    '<button type="button" id="send" class="primary" title="send" disabled="" aria-hidden="false" data-ready="true">send</button>',
  )
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).disabled).toBe(true)

  const element = screen.getByRole<HTMLButtonElement>("button", { name: "send" })

  act(() => {
    active.write(false)
  })

  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true })).toBe(element)
  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true }).className).toBe(
    "secondary",
  )
  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true }).hasAttribute("id")).toBe(
    false,
  )
  expect(
    screen.getByRole<HTMLButtonElement>("button", { hidden: true }).hasAttribute("title"),
  ).toBe(false)
  expect(
    screen.getByRole<HTMLButtonElement>("button", { hidden: true }).getAttribute("aria-hidden"),
  ).toBe("true")
  expect(
    screen.getByRole<HTMLButtonElement>("button", { hidden: true }).getAttribute("data-ready"),
  ).toBe("false")
  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true }).disabled).toBe(false)

  unmount()
})
