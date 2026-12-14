import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

describe("signal-write", () => {
  it("updates option selection directly without a select value prop", async () => {
    const first = Signal(true)
    const second = Signal(false)

    const { act } = render(
      <select aria-label="Choice">
        <option value="a" selected={first}>
          A
        </option>
        <option value="b" selected={second}>
          B
        </option>
      </select>,
    )

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")
    expect(screen.getByRole("option", { name: "A" })).toHaveProperty("selected", true)
    expect(screen.getByRole("option", { name: "B" })).toHaveProperty("selected", false)

    await act(() => {
      first.write(false)
      second.write(true)
    })

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("b")
    expect(screen.getByRole("option", { name: "A" })).toHaveProperty("selected", false)
    expect(screen.getByRole("option", { name: "B" })).toHaveProperty("selected", true)
  })
})

describe("user-edits", () => {
  it("leaves selected sources unchanged after native selection edits", async ({ monitor }) => {
    const user = userEvent.setup()
    const first = Signal(true)
    const second = Signal(false)

    render(
      <select aria-label="Choice">
        <option value="a" selected={first}>
          A
        </option>
        <option value="b" selected={second}>
          B
        </option>
      </select>,
    )

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")
    expect(first.read(monitor)).toBe(true)
    expect(second.read(monitor)).toBe(false)

    await user.selectOptions(screen.getByRole("combobox", { name: "Choice" }), "b")

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("b")
    expect(first.read(monitor)).toBe(true)
    expect(second.read(monitor)).toBe(false)
  })
})

describe("component-render", () => {
  it("restores selected flags from their sources on an unrelated component render", async () => {
    const user = userEvent.setup()
    const tick = Signal(0)
    const first = Signal(true)
    const second = Signal(false)

    const App = () => {
      use(tick)
      return (
        <select aria-label="Choice">
          <option value="a" selected={first}>
            A
          </option>
          <option value="b" selected={second}>
            B
          </option>
        </select>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")

    await user.selectOptions(screen.getByRole("combobox", { name: "Choice" }), "b")

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("b")

    await act(() => tick.write(1))

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")
  })
})
