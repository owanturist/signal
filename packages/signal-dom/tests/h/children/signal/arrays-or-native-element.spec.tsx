import { Signal } from "@owanturist/signal"
import type { Node } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("replacement", () => {
  it("retains its position between siblings as output changes shape", async () => {
    const source = Signal<Node>(null)

    const { act } = render(
      <section aria-label="Preview">
        <span>before|</span>
        {source}
        <span>|after</span>
      </section>,
    )

    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("before||after")

    const before = screen.getByText("before|")
    const after = screen.getByText("|after")

    await act(() => {
      source.write(["a", [<strong>b</strong>, null, 2]])
    })

    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("before|ab2|after")

    await act(() => {
      source.write(false)
    })

    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("before||after")
    expect(screen.queryByText("b")).not.toBeInTheDocument()

    await act(() => {
      source.write(<em>again</em>)
    })

    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("before|again|after")
    expect(screen.getByText("before|")).toBe(before)
    expect(screen.getByText("|after")).toBe(after)
  })
})
