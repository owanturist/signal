import { Signal } from "@owanturist/signal"
import { keyed, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

it("retains surviving item state and initializes removed items afresh on return", async () => {
  const user = userEvent.setup()
  const items = Signal([
    { id: 1, name: "a" },
    { id: 2, name: "b" },
  ])

  const App = () => (
    <div>
      {use(items).map((item) =>
        keyed(item.id, () => {
          const count = useRef(() => Signal(0))

          return (
            <button type="button" onClick={() => count.write((value) => value + 1)}>
              {item.name}:{use(count)}
            </button>
          )
        }),
      )}
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0b:0")

  await user.click(screen.getByRole("button", { name: "b:0" }))

  expect(text(root)).toBe("a:0b:1")

  act(() => {
    items.write((current) => [...current].reverse())
  })
  expect(text(root)).toBe("b:1a:0")

  await user.click(screen.getByRole("button", { name: "a:0" }))

  expect(text(root)).toBe("b:1a:1")

  // an item that leaves loses its state
  act(() => {
    items.write((current) => current.filter((item) => item.id !== 2))
  })
  act(() => {
    items.write((current) => [...current, { id: 2, name: "b" }])
  })
  expect(text(root)).toBe("a:1b:0")

  unmount()
})
