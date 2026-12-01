import { Signal } from "@owanturist/signal"
import { keyed, use, useRef } from "@owanturist/signal-dom"
import { fireEvent, screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

it("moves keyed elements while preserving their state and native listeners", async () => {
  const user = userEvent.setup()
  const items = Signal(["a", "b"])

  const App = () => (
    <div>
      {use(items).map((item) =>
        keyed(item, () => {
          const count = useRef(() => Signal(0))

          return (
            <button type="button" onClick={() => count.write((value) => value + 1)}>
              {item}:{use(count)}
            </button>
          )
        }),
      )}
    </div>
  )

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("a:0b:0")

  const first = screen.getByRole("button", { name: "a:0" })
  const second = screen.getByRole("button", { name: "b:0" })

  await user.click(second)

  expect(container.textContent).toBe("a:0b:1")

  act(() => {
    items.write(["b", "c", "a"])
  })

  expect(container.textContent).toBe("b:1c:0a:0")
  expect(screen.getAllByRole("button")[0]).toBe(second)
  expect(screen.getAllByRole("button")[2]).toBe(first)

  await user.click(first)

  expect(container.textContent).toBe("b:1c:0a:1")

  act(() => {
    items.write(["a"])
  })

  expect(container.textContent).toBe("a:1")
  expect(second?.parentNode).toBeNull()

  act(() => {
    fireEvent.click(second)
  })

  expect(container.textContent).toBe("a:1")

  unmount()
})
