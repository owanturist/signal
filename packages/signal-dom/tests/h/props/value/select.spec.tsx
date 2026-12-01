import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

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

describe("user-edits", () => {
  it("restores controlled selection on render while leaving uncontrolled selection alone", async () => {
    const user = userEvent.setup()
    const tick = Signal(0)

    const App = () => {
      use(tick)
      return (
        <>
          <select aria-label="Controlled" value="a">
            <option value="a">A</option>
            <option value="b">B</option>
          </select>
          <select aria-label="Uncontrolled">
            <option value="a">A</option>
            <option value="b">B</option>
          </select>
        </>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByRole("combobox", { name: "Controlled" })).toHaveValue("a")
    expect(screen.getByRole("combobox", { name: "Uncontrolled" })).toHaveValue("a")

    await user.selectOptions(screen.getByRole("combobox", { name: "Controlled" }), "b")
    await user.selectOptions(screen.getByRole("combobox", { name: "Uncontrolled" }), "b")

    expect(screen.getByRole("combobox", { name: "Controlled" })).toHaveValue("b")
    expect(screen.getByRole("combobox", { name: "Uncontrolled" })).toHaveValue("b")

    act(() => tick.write(1))

    expect(screen.getByRole("combobox", { name: "Controlled" })).toHaveValue("a")
    expect(screen.getByRole("combobox", { name: "Uncontrolled" })).toHaveValue("b")
  })
})

describe("input-contract", () => {
  it("applies selected directly to option elements without controlling the select value", () => {
    const selected = Signal(false)

    const App = () => (
      <select aria-label="Choice">
        <option value="a" selected={!use(selected)}>
          A
        </option>
        <option value="b" selected={use(selected)}>
          B
        </option>
      </select>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")

    act(() => selected.write(true))

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("b")
  })
})
