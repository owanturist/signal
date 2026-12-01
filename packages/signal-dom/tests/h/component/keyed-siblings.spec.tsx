import { Signal } from "@owanturist/signal"
import { keyed, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

const Counter = ({ label }: { label: string }) => {
  const count = useRef(() => Signal(0))

  return (
    <button type="button" onClick={() => count.write((value) => value + 1)}>
      {label}:{use(count)}
    </button>
  )
}

describe("reorder", () => {
  it("retains each item's state", async () => {
    const user = userEvent.setup()
    const labels = Signal(["a", "b"])

    const App = () => (
      <div>{use(labels).map((label) => keyed(label, () => <Counter label={label} />))}</div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))

    expect(text(root)).toBe("a:0b:1")

    act(() => {
      labels.write(["b", "a"])
    })
    expect(text(root)).toBe("b:1a:0")

    unmount()
  })

  it("retains components inside keyed host nodes", async () => {
    const user = userEvent.setup()
    const labels = Signal(["a", "b"])

    const App = () => (
      <div>
        {use(labels).map((label) =>
          keyed(label, () => (
            <div>
              <Counter label={label} />
            </div>
          )),
        )}
      </div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))

    expect(text(root)).toBe("a:0b:1")

    act(() => {
      labels.write(["b", "a"])
    })
    expect(text(root)).toBe("b:1a:0")

    unmount()
  })
})
