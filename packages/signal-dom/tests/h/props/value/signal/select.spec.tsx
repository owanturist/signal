import { Signal } from "@owanturist/signal"
import { Portal, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../../helpers"

describe("commit-order", () => {
  it("uses the committed control when a portaled option's bound value changes", async () => {
    const value = Signal("local")
    const option = Signal("unavailable")
    const host = render(
      <select aria-label="Choice" value={value}>
        <option value="local">Local</option>
      </select>,
    )
    const select = screen.getByRole("combobox", { name: "Choice" })
    const source = render(
      <Portal target={select}>
        <option value={option}>Remote</option>
      </Portal>,
    )

    expect(select).toHaveValue("local")
    await host.act(() => value.write("remote"))

    expect(select).toHaveProperty("selectedIndex", -1)
    await source.act(() => option.write("remote"))

    expect(select).toHaveValue("remote")
    await source.act(() => option.write("unavailable"))

    expect(select).toHaveProperty("selectedIndex", -1)
  })

  it("applies the value after pending option updates", async () => {
    const value = Signal("a")
    const option = Signal("a")

    const { act, unmount } = render(
      <select aria-label="Choice" value={value}>
        <option value={option}>choice</option>
        <option value="other">other</option>
      </select>,
    )

    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Choice" }).value).toBe("a")
    expect(screen.getByRole<HTMLOptionElement>("option", { name: "choice" }).value).toBe("a")

    await act(() => {
      value.write("b")
      option.write("b")
    })

    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Choice" }).value).toBe("b")
    expect(screen.getByRole<HTMLOptionElement>("option", { name: "choice" }).value).toBe("b")

    unmount()
  })
})

describe("user-edits", () => {
  it("does not write native edits to the bound source", async ({ monitor }) => {
    const user = userEvent.setup()
    const value = Signal("a")

    render(
      <select aria-label="Choice" value={value}>
        <option value="a">A</option>
        <option value="b">B</option>
      </select>,
    )

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")
    expect(value.read(monitor)).toBe("a")

    await user.selectOptions(screen.getByRole("combobox", { name: "Choice" }), "b")

    expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("b")
    expect(value.read(monitor)).toBe("a")
  })
})

describe("component-render", () => {
  it("restores the bound selection after a native edit", async () => {
    const user = userEvent.setup()
    const value = Signal("a")
    const tick = Signal(0)

    const App = () => {
      use(tick)
      return (
        <select aria-label="Choice" value={value}>
          <option value="a">A</option>
          <option value="b">B</option>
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
