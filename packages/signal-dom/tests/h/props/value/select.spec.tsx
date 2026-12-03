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
  it.each([undefined, "missing"])("clears selection for an unmatched value: %s", (value) => {
    render(
      <select aria-label="Choice" value={value}>
        <option value="">Empty</option>
        <option value="a">A</option>
      </select>,
    )

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveProperty("value", "")
    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveProperty("selectedIndex", -1)
  })

  it.each([undefined, "missing"])(
    "clears an existing selection for an unmatched value: %s",
    (next) => {
      const value = Signal<string | undefined>("a")

      const App = () => (
        <select aria-label="Choice" value={use(value)}>
          <option value="">Empty</option>
          <option value="a">A</option>
        </select>
      )

      const { act } = render(<App />)

      expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")

      act(() => value.write(next))

      expect(screen.getByRole("combobox", { name: "Choice" })).toHaveProperty("value", "")
      expect(screen.getByRole("combobox", { name: "Choice" })).toHaveProperty("selectedIndex", -1)
    },
  )

  it("applies a scalar controlled value to a multiple select", () => {
    render(
      <select multiple={true} aria-label="Choice" value="b">
        <option value="a">A</option>
        <option value="b">B</option>
      </select>,
    )

    expect(screen.getByRole("listbox", { name: "Choice" })).toHaveValue(["b"])
  })

  it("rejects array values rather than silently stringifying multiple selections", () => {
    expect(() =>
      render(
        <select
          multiple={true}
          aria-label="Choice"
          // @ts-expect-error Array values intentionally exercise the runtime scalar-value guard.
          value={["a", "b"]}
        >
          <option value="a">A</option>
          <option value="b">B</option>
        </select>,
      ),
    ).toThrow(
      new TypeError('The "value" prop on <select> must be a scalar. Arrays are unsupported.'),
    )
  })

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

describe("removal", () => {
  it("resets the native property when control is removed, then preserves later edits", async () => {
    const user = userEvent.setup()
    const controlled = Signal(true)
    const tick = Signal(0)

    const App = () => {
      use(tick)
      const props = use(controlled) ? { value: "a" } : {}
      return (
        <select aria-label="Value" {...props}>
          <option value="a">A</option>
          <option value="b">B</option>
        </select>
      )
    }

    const { act } = render(<App />)

    const element = screen.getByRole("combobox", { name: "Value" })

    expect(element).toHaveValue("a")

    act(() => controlled.write(false))

    expect(element).toHaveProperty("value", "")

    await user.selectOptions(element, "b")

    act(() => tick.write(1))

    expect(element).toHaveValue("b")
  })
})
