import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("update", () => {
  it("applies the value after option children are created or updated", () => {
    const value = Signal("b")

    const App = () => (
      <select aria-label="Choice" value={use(value)}>
        <option value="a">A</option>
        <option value="b">B</option>
      </select>
    )

    const { act, unmount } = render(<App />)

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("b")
    expect(screen.getByRole("option", { selected: true })).toBe(
      screen.getByRole("option", { name: "B" }),
    )

    act(() => {
      value.write("a")
    })

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")
    expect(screen.getByRole("option", { selected: true })).toBe(
      screen.getByRole("option", { name: "A" }),
    )

    unmount()
  })
})
