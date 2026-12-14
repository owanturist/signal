import { Signal } from "@owanturist/signal"
import { Portal, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

const ARRAY_SELECT_VALUE_ERROR = new TypeError(
  'The "value" prop on <select> must be a scalar. Arrays are unsupported.',
)

describe("update", () => {
  it("selects a matching option when the select's ref becomes a portal target", async () => {
    const target = Signal<HTMLSelectElement | null>(null)
    const Choice = () => (
      <>
        <select aria-label="Choice" value="remote" ref={target}>
          <option value="local">Local</option>
        </select>
        <Portal target={use(target)}>
          <option value="remote">Remote</option>
        </Portal>
      </>
    )

    const { act } = render(<Choice />)

    const select = screen.getByRole("combobox", { name: "Choice" })
    expect(select).toHaveProperty("selectedIndex", -1)
    await act()

    expect(select).toHaveValue("remote")
  })

  it("reapplies both controls when a source root retargets or unmounts its option group", async () => {
    render(
      <>
        <select aria-label="First" value="remote">
          <option value="local">First local</option>
        </select>
        <select aria-label="Second" value="remote">
          <option value="local">Second local</option>
        </select>
      </>,
    )
    const first = screen.getByRole("combobox", { name: "First" })
    const second = screen.getByRole("combobox", { name: "Second" })
    const Choices = ({ target }: { target: HTMLElement }) => (
      <Portal target={target}>
        <optgroup label="Remote">
          <option value="remote">Remote</option>
        </optgroup>
      </Portal>
    )

    expect(first).toHaveProperty("selectedIndex", -1)
    expect(second).toHaveProperty("selectedIndex", -1)
    const source = render(<Choices target={first} />)

    expect(first).toHaveValue("remote")
    expect(second).toHaveProperty("selectedIndex", -1)
    await source.rerender(<Choices target={second} />)

    expect(first).toHaveProperty("selectedIndex", -1)
    expect(second).toHaveValue("remote")
    source.unmount()

    expect(second).toHaveProperty("selectedIndex", -1)
  })

  it("selects a portaled option when its reactive text becomes the controlled value", async () => {
    const label = Signal("Draft")
    render(
      <select aria-label="Choice" value="Ready">
        <option>Local</option>
      </select>,
    )
    const select = screen.getByRole("combobox", { name: "Choice" })
    const source = render(
      <Portal target={select}>
        <option>{label}</option>
      </Portal>,
    )

    expect(select).toHaveProperty("selectedIndex", -1)
    await source.act(() => label.write("Ready"))

    expect(select).toHaveValue("Ready")
    await source.act(() => label.write("Changed"))

    expect(select).toHaveProperty("selectedIndex", -1)
  })

  it("restores the current native selection when a portaled option rolls back", async () => {
    const user = userEvent.setup()
    render(
      <select aria-label="Choice" value="controlled">
        <option value="controlled">Controlled</option>
        <option value="edited">Edited</option>
      </select>,
    )
    const select = screen.getByRole("combobox", { name: "Choice" })
    const source = render(null)

    expect(select).toHaveValue("controlled")
    await user.selectOptions(select, "edited")

    expect(select).toHaveValue("edited")
    const failure = new Error("option commit failed")
    const title = {
      read: () => {
        throw failure
      },
    }
    await expect(
      source.rerender(
        <>
          <Portal target={select}>
            <option value="speculative" selected={true}>
              Speculative
            </option>
          </Portal>
          <p title={title} />
        </>,
      ),
    ).rejects.toThrow(failure)

    expect(screen.queryByRole("option", { name: "Speculative" })).toBeNull()
    expect(select).toHaveValue("edited")
  })

  it("applies the value after option children are created or updated", async () => {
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

    await act(() => {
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

    await act(() => tick.write(1))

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
    async (next) => {
      const value = Signal<string | undefined>("a")

      const App = () => (
        <select aria-label="Choice" value={use(value)}>
          <option value="">Empty</option>
          <option value="a">A</option>
        </select>
      )

      const { act } = render(<App />)

      expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")

      await act(() => value.write(next))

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
    ).toThrow(ARRAY_SELECT_VALUE_ERROR)
  })

  it("applies selected directly to option elements without controlling the select value", async () => {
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

    await act(() => selected.write(true))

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

    await act(() => controlled.write(false))

    expect(element).toHaveProperty("value", "")

    await user.selectOptions(element, "b")

    const source = render(
      <Portal target={element}>
        <option value="remote">Remote</option>
      </Portal>,
    )
    expect(element).toHaveValue("b")
    source.unmount()

    await act(() => tick.write(1))

    expect(element).toHaveValue("b")
  })
})
