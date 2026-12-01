import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("clears styles when the style value becomes null", () => {
  const style = Signal<{ height: number } | null>({ height: 10 })

  const App = () => <section aria-label="Preview" style={use(style)} />

  const { act } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")

  act(() => {
    style.write(null)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.cssText).toBe("")
})
