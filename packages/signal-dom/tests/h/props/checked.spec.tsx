import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

describe("update", () => {
  it("restores native edits even when the prop is unchanged", async () => {
    const user = userEvent.setup()
    const tick = Signal(0)

    const App = () => {
      use(tick)

      return (
        <div>
          <input type="checkbox" aria-label="Enabled" checked={true} />
        </div>
      )
    }

    const { act, unmount } = render(<App />)

    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Enabled" }).checked).toBe(true)

    const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Enabled",
      checked: true,
    })

    expect(checkbox).toBeInstanceOf(HTMLInputElement)

    await user.click(checkbox)

    expect(checkbox).not.toBeChecked()

    await act(() => {
      tick.write(1)
    })

    expect(checkbox.checked).toBe(true)

    unmount()
  })
})

describe("removal", () => {
  it("resets the native property when control is removed, then preserves later edits", async () => {
    const user = userEvent.setup()
    const controlled = Signal(true)
    const tick = Signal(0)

    const App = () => {
      use(tick)
      const props = use(controlled) ? { checked: true } : {}
      return <input type="checkbox" aria-label="Value" {...props} />
    }

    const { act } = render(<App />)

    const element = screen.getByRole("checkbox", { name: "Value" })

    expect(element).toBeChecked()

    await act(() => controlled.write(false))

    expect(element).not.toBeChecked()

    await user.click(element)

    await act(() => tick.write(1))

    expect(element).toBeChecked()
  })
})
