import { Signal } from "@owanturist/signal"
import type { Child } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it.each([
  { value: null, expected: "" },
  { value: undefined, expected: "" },
  { value: false, expected: "" },
  { value: true, expected: "" },
  { value: "", expected: "" },
  { value: 0, expected: "0" },
  { value: 42, expected: "42" },
  { value: "ready", expected: "ready" },
])("renders $value without a component read", ({ value, expected }) => {
  const source = Signal<Child>(value)

  render(<output aria-label="Value">{source}</output>)

  expect(screen.getByRole("status", { name: "Value" }).textContent).toBe(expected)
})
