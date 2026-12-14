import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("replacement", () => {
  it("keeps subscriptions for repeated occurrences independent", async () => {
    const source = Signal("first")
    const visible = Signal(true)

    const App = () => (
      <output aria-label="Value">
        {use(visible) && source}|{source}
      </output>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first|first")

    await act(() => {
      source.write("second")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second|second")

    await act(() => {
      visible.write(false)
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("|second")

    await act(() => {
      source.write("third")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("|third")
  })
})
