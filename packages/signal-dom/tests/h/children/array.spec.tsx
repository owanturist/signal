import { Signal } from "@owanturist/signal"
import { keyed, snapshot, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("initial", () => {
  it("flattens nested arrays in the DOM and snapshots", () => {
    const { container, root, unmount } = render(
      <div>{["a", [<span>b</span>, null, false, true, undefined, 2]]}</div>,
    )

    expect(container).toHaveTextContent("ab2")
    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: {},
      children: ["a", { tag: "span", props: {}, children: ["b"] }, "2"],
    })

    unmount()
  })
})

describe("same-identity", () => {
  it("updates nested arrays while retaining keyed siblings in their array region", async () => {
    const reversed = Signal(false)

    const App = () => (
      <div>
        {[
          <span>before</span>,
          use(reversed)
            ? [
                [
                  keyed("b", () => <button type="button">B</button>),
                  keyed("a", () => <button type="button">A</button>),
                ],
              ]
            : [
                [
                  keyed("a", () => <button type="button">A</button>),
                  keyed("b", () => <button type="button">B</button>),
                ],
              ],
          <span>after</span>,
        ]}
      </div>
    )

    const { act } = render(<App />)

    const first = screen.getByRole("button", { name: "A" })
    const second = screen.getByRole("button", { name: "B" })

    expect(screen.getAllByRole("button")).toStrictEqual([first, second])

    await act(() => reversed.write(true))

    expect(screen.getAllByRole("button")).toStrictEqual([second, first])
  })
})
