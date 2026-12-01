import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("updates the DOM automatically in a microtask", async () => {
  const count = Signal(0)

  const App = () => use(count)

  const { container, unmount } = render(<App />)

  expect(container.textContent).toBe("0")

  count.write(1)

  expect(container.textContent).toBe("0")

  await Promise.resolve()

  expect(container.textContent).toBe("1")

  unmount()
})

it("switches between empty, text, and element root output", () => {
  const container = document.createElement("main")
  const mode = Signal(0)

  const App = () => (use(mode) === 0 ? null : use(mode) === 1 ? "hello" : <div>hello</div>)

  const { act, unmount } = render(<App />, { container })

  expect(container.textContent).toBe("")

  act(() => {
    mode.write(1)
  })

  expect(container.textContent).toBe("hello")
  expect(screen.getByText("hello")).toBe(container)

  act(() => {
    mode.write(2)
  })

  expect(screen.getByText("hello").textContent).toBe("hello")

  act(() => {
    mode.write(0)
  })

  expect(container.textContent).toBe("")
  expect(screen.queryByText("hello")).toBeNull()

  unmount()
})
