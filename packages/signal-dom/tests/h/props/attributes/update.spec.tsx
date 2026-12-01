import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("updates class aliases and aria/data strings on the retained element", () => {
  const active = Signal(true)

  const App = () => (
    <button
      type="button"
      {...(use(active)
        ? { className: "primary", "aria-hidden": false, "data-ready": true }
        : { class: "secondary", "aria-hidden": true, "data-ready": false })}
    >
      send
    </button>
  )

  const { act } = render(<App />)
  const element = screen.getByRole("button", { name: "send" })

  expect(element.className).toBe("primary")
  expect(element.getAttribute("aria-hidden")).toBe("false")
  expect(element.getAttribute("data-ready")).toBe("true")

  act(() => {
    active.write(false)
  })

  expect(screen.getByRole("button", { hidden: true })).toBe(element)
  expect(element.className).toBe("secondary")
  expect(element.getAttribute("aria-hidden")).toBe("true")
  expect(element.getAttribute("data-ready")).toBe("false")
})
