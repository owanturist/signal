import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("replaces existing container children and supports empty root output", () => {
  const container = document.createElement("main")
  const mode = Signal(0)

  const App = () => (use(mode) === 0 ? null : use(mode) === 1 ? "hello" : <div>hello</div>)

  container.append(document.createElement("aside"))

  const { act, unmount } = render(<App />, { container })

  expect(screen.queryByRole("complementary")).toBeNull()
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

  expect(container.childNodes).toHaveLength(0)
})
