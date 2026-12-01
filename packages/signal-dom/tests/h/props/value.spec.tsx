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
          <input aria-label="Message" value="hello" />
        </div>
      )
    }

    const { act, unmount } = render(<App />)

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("hello")

    const text = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

    expect(text).toBeInstanceOf(HTMLInputElement)

    await user.clear(text)
    await user.type(text, "edited")

    expect(text).toHaveValue("edited")

    act(() => {
      tick.write(1)
    })

    expect(text.value).toBe("hello")

    unmount()
  })
})

describe("user-edits", () => {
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
})
