import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

describe("component-render", () => {
  it("restores native edits without writing back to the signal", async ({ monitor }) => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const checked = Signal(true)
    const tick = Signal(0)

    const App = () => {
      use(tick)
      log.push("render")

      return (
        <section aria-label="Preview">
          <input aria-label="Enabled" type="checkbox" checked={checked} />
        </section>
      )
    }

    const { act, unmount } = render(<App />)
    const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Enabled",
      checked: true,
    })

    expect(checkbox.checked).toBe(true)
    expect(checked.read(monitor)).toBe(true)
    expect(log).toStrictEqual(["render"])

    await user.click(checkbox)

    expect(checkbox).not.toBeChecked()

    expect(checked.read(monitor)).toBe(true)

    await act(() => {
      tick.write(1)
    })

    expect(checkbox.checked).toBe(true)
    expect(log).toStrictEqual(["render", "render"])

    unmount()
  })
})

describe("signal-write", () => {
  it("patches the bound checked state without rendering the component", async () => {
    const log: Array<string> = []

    const checked = Signal(true)

    const App = () => {
      log.push("render")

      return <input aria-label="Enabled" type="checkbox" checked={checked} />
    }

    const { act } = render(<App />)

    expect(screen.getByRole("checkbox", { name: "Enabled" })).toBeChecked()
    expect(log).toStrictEqual(["render"])

    await act(() => {
      checked.write(false)
    })

    expect(screen.getByRole("checkbox", { name: "Enabled" })).not.toBeChecked()
    expect(log).toStrictEqual(["render"])
  })
})
