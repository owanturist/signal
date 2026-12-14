import { Signal } from "@owanturist/signal"
import { keyed, mount, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../helpers"

const DUPLICATE_SIBLING_KEY_ERROR = new Error("Two siblings share the key 1.")

describe("reorder", () => {
  it("lets the outer scope override the returned node's key", async () => {
    const user = userEvent.setup()
    const labels = Signal(["a", "b"])

    const Row = ({ label }: { label: string }) => {
      const count = useRef(() => Signal(0))

      return (
        <button type="button" onClick={() => count.write((value) => value + 1)}>
          {label}:{use(count)}
        </button>
      )
    }

    function useRow(label: string) {
      return keyed("row", () => <Row label={label} />)
    }

    const App = () => <div>{use(labels).map((label) => keyed(label, () => useRow(label)))}</div>

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))
    await act(() => {
      labels.write(["b", "a"])
    })

    // every row would share the custom hook's key "row" if the loop's key didn't win
    expect(text(root)).toBe("b:1a:0")

    unmount()
  })
})

describe("errors", () => {
  it("rejects duplicate sibling identities", () => {
    const Item = () => <div />

    const App = () => (
      <div>
        {keyed(1, () => (
          <Item />
        ))}
        {keyed(1, () => (
          <Item />
        ))}
      </div>
    )

    expect(() => mount(<App />)).toThrow(DUPLICATE_SIBLING_KEY_ERROR)
  })
})
