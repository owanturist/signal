import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../../../helpers"

it("patches the bound value without rendering the component", () => {
  const log: Array<string> = []

  const value = Signal("first")

  const App = () => {
    log.push("render")

    return <input aria-label="Message" value={value} />
  }

  const { act } = render(<App />)

  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("first")
  expect(log).toStrictEqual(["render"])

  act(() => {
    value.write("second")
  })

  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("second")
  expect(log).toStrictEqual(["render"])
})
