import { Signal } from "@owanturist/signal"
import { use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

it("initializes once and retains the value across renders", async () => {
  const user = userEvent.setup()
  const tick = Signal(0)
  const init = vi.fn(() => Signal(0))

  const App = () => {
    use(tick)

    const count = useRef(init)

    expectTypeOf(count).toEqualTypeOf<Signal<number>>()

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        count:{use(count)}
      </button>
    )
  }

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("count:0")
  expect(init).toHaveBeenCalledOnce()

  await user.click(screen.getByRole("button", { name: "count:0" }))

  expect(text(root)).toBe("count:1")

  act(() => {
    tick.write(1)
  })
  expect(text(root)).toBe("count:1")
  expect(init).toHaveBeenCalledOnce()

  unmount()
})
