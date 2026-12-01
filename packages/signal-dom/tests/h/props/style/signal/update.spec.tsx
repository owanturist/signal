import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("removes obsolete styles using the previously resolved values", () => {
  const bound = Signal(true)
  const style = Signal<string | Record<string, number | string> | null>({
    color: "red",
    width: 10,
  })

  const App = () => <section aria-label="Preview" style={use(bound) ? style : { height: 5 }} />

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("red")
  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("10px")

  act(() => {
    style.write({ color: "blue" })
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("blue")
  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

  act(() => {
    style.write("opacity: 0.5")
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")

  act(() => {
    bound.write(false)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")

  act(() => {
    style.write(null)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")

  unmount()
})
