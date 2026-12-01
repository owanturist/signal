import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

describe("commit-order", () => {
  it("applies the value after pending option updates", () => {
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

    act(() => {
      value.write("b")
      option.write("b")
    })

    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Choice" }).value).toBe("b")
    expect(screen.getByRole<HTMLOptionElement>("option", { name: "choice" }).value).toBe("b")

    unmount()
  })
})
