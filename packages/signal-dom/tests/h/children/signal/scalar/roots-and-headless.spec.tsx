import { Signal } from "@owanturist/signal"
import { act, mount, snapshot } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("settles each root independently", () => {
  const source = Signal("first")

  const first = render(<output aria-label="First">{source}</output>)
  const second = render(<output aria-label="Second">{source}</output>)

  expect(screen.getByRole("status", { name: "First" })).toHaveTextContent("first")
  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("first")

  first.act(() => {
    source.write("second")
  })

  expect(screen.getByRole("status", { name: "First" })).toHaveTextContent("second")
  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("first")

  second.act(() => undefined)

  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("second")

  first.unmount()

  second.act(() => {
    source.write("third")
  })

  expect(screen.queryByRole("status", { name: "First" })).not.toBeInTheDocument()
  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("third")
})

it("updates headless snapshots", () => {
  const source = Signal("first")

  const root = mount(source)

  expect(snapshot(root)).toBe("first")

  act(root, () => {
    source.write("second")
  })

  expect(snapshot(root)).toBe("second")

  root.unmount()
})
