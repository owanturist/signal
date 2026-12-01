import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("updates style objects, CSS text, custom properties, and removed styles", () => {
  const style = Signal<unknown>({
    width: 20,
    opacity: 0.5,
    backgroundColor: "red",
    "--color": "blue",
  })

  const App = () => <section aria-label="Preview" style={use(style)} />

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("20px")
  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")
  expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("red")
  expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
    "blue",
  )

  act(() => {
    style.write({ width: 0, "--color": "green" })
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("0px")
  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
    "green",
  )

  act(() => {
    style.write("color: purple;")
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("purple")
  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

  act(() => {
    style.write({ height: 10 })
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")
  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")

  act(() => {
    style.write(null)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.cssText).toBe("")

  unmount()
})
