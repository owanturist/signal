import { Signal } from "@owanturist/signal"
import { keyed, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

function useCounter() {
  const count = useRef(() => Signal(0))

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

it("retains independent state for each helper call", async () => {
  const user = userEvent.setup()
  const App = () => {
    const menu = keyed("menu", () => useCounter())
    const dialog = keyed("dialog", () => useCounter())

    return (
      <div>
        <button type="button" onClick={menu.increment}>
          menu:{use(menu.count)}
        </button>
        <button type="button" onClick={dialog.increment}>
          dialog:{use(dialog.count)}
        </button>
      </div>
    )
  }

  const { root, unmount } = render(<App />)

  expect(text(root)).toBe("menu:0dialog:0")

  await user.click(screen.getByRole("button", { name: "menu:0" }))

  expect(text(root)).toBe("menu:1dialog:0")

  unmount()
})

it("retains independent state through nested scopes", async () => {
  const user = userEvent.setup()
  function usePair() {
    return [keyed("first", () => useCounter()), keyed("second", () => useCounter())] as const
  }

  const App = () => {
    const [left, right] = keyed("left", () => usePair())
    const [other] = keyed("right", () => usePair())

    return (
      <div>
        <button type="button" onClick={left.increment}>
          left:{use(left.count)}
        </button>
        <button type="button" onClick={right.increment}>
          right:{use(right.count)}
        </button>
        <button type="button" onClick={other.increment}>
          other:{use(other.count)}
        </button>
      </div>
    )
  }

  const { root, unmount } = render(<App />)

  expect(text(root)).toBe("left:0right:0other:0")

  await user.click(screen.getByRole("button", { name: "right:0" }))
  await user.click(screen.getByRole("button", { name: "other:0" }))
  await user.click(screen.getByRole("button", { name: "other:1" }))

  expect(text(root)).toBe("left:0right:1other:2")

  unmount()
})
