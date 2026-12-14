import { Signal } from "@owanturist/signal"
import { keyed, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("component-render", () => {
  it("keeps number and string hook scopes independent", () => {
    const keys = [1, "1"]

    const App = () => <p>{keys.map((key) => keyed(key, () => useRef(typeof key)))}</p>

    render(<App />)

    expect(screen.getByText("numberstring")).toBeInTheDocument()
  })
})

describe("reorder", () => {
  it("retains distinct sibling instances for number and string keys", async () => {
    const keys = Signal([1, "1"])

    const Item = ({ label }: { label: string }) => <button type="button">{label}</button>

    const App = () => (
      <div>{use(keys).map((key) => keyed(key, () => <Item label={typeof key} />))}</div>
    )

    const { act } = render(<App />)

    expect(screen.getAllByRole("button")).toHaveLength(2)
    expect(screen.getAllByRole("button")[0]).toHaveTextContent("number")
    expect(screen.getAllByRole("button")[1]).toHaveTextContent("string")

    const number = screen.getByRole("button", { name: "number" })
    const string = screen.getByRole("button", { name: "string" })

    await act(() => keys.write(["1", 1]))

    expect(screen.getAllByRole("button")).toStrictEqual([string, number])
  })
})
