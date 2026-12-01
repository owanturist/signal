import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("patches the bound checked state without rendering the component", () => {
  const log: Array<string> = []

  const checked = Signal(true)

  const App = () => {
    log.push("render")

    return <input aria-label="Enabled" type="checkbox" checked={checked} />
  }

  const { act } = render(<App />)

  expect(screen.getByRole("checkbox", { name: "Enabled" })).toBeChecked()
  expect(log).toStrictEqual(["render"])

  act(() => {
    checked.write(false)
  })

  expect(screen.getByRole("checkbox", { name: "Enabled" })).not.toBeChecked()
  expect(log).toStrictEqual(["render"])
})
