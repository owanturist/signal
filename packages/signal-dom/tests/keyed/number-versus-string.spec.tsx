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
  it("retains distinct sibling instances for number and string keys", () => {
    const keys = Signal<Array<number | string>>([1, "1"])

    const Item = ({ label }: { label: string }) => <button type="button">{label}</button>

    const App = () => (
      <div>{use(keys).map((key) => keyed(key, () => <Item label={typeof key} />))}</div>
    )

    const { act } = render(<App />)

    expect(screen.getAllByRole("button").map((node) => node.textContent)).toStrictEqual([
      "number",
      "string",
    ])

    const number = screen.getByRole("button", { name: "number" })
    const string = screen.getByRole("button", { name: "string" })

    act(() => keys.write(["1", 1]))

    expect(screen.getAllByRole("button")).toStrictEqual([string, number])
  })
})
