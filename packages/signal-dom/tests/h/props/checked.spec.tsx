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

    act(() => {
      tick.write(1)
    })

    expect(checkbox.checked).toBe(true)

    unmount()
  })
})
