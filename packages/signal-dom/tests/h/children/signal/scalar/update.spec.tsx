import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("updates the retained text node without rendering the parent", () => {
  const log: Array<string> = []

  const source = Signal(0)

  const Sibling = () => {
    log.push("sibling")

    return <p>unchanged</p>
  }

  const App = () => {
    log.push("parent")

    return (
      <section aria-label="Preview">
        <output aria-label="Value">{source}</output>
        <Sibling />
      </section>
    )
  }

  const { act } = render(<App />)

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("0")
  expect(log).toStrictEqual(["parent", "sibling"])

  const element = screen.getByRole("status", { name: "Value" })
  const text = element.firstChild
  const sibling = screen.getByText("unchanged")

  act(() => {
    source.write(1)
    source.write(2)
    source.write(3)
  })

  expect(screen.getByRole("status", { name: "Value" })).toBe(element)
  expect(element).toHaveTextContent("3")
  expect(element.firstChild).toBe(text)
  expect(screen.getByText("unchanged")).toBe(sibling)
  expect(log).toStrictEqual(["parent", "sibling"])
})
