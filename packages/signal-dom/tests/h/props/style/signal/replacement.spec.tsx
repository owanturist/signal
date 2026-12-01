import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("clears the resolved CSS text and disconnects a replaced binding", () => {
  const bound = Signal(true)
  const style = Signal<string | null>("opacity: 0.5")

  const App = () => <section aria-label="Preview" style={use(bound) ? style : { height: 5 }} />

  const { act } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")
  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("")

  act(() => {
    bound.write(false)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")

  act(() => {
    style.write(null)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")
})
