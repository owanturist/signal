import { h } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("infers callback ref element types for JSX and element factories", () => {
  const log: Array<Element | null> = []

  render(
    <>
      <input
        aria-label="Name"
        ref={(element) => {
          expectTypeOf(element).toEqualTypeOf<HTMLInputElement | null>()
          log.push(element)
        }}
      />
      {h(
        "button",
        {
          type: "button",
          ref(element) {
            expectTypeOf(element).toEqualTypeOf<HTMLButtonElement | null>()
            log.push(element)
          },
        },
        "action",
      )}
      <svg
        role="img"
        aria-label="Diagram"
        ref={(element) => {
          expectTypeOf(element).toEqualTypeOf<SVGSVGElement | null>()
          log.push(element)
        }}
      />
    </>,
  )

  expect(log).toStrictEqual([
    screen.getByRole("textbox", { name: "Name" }),
    screen.getByRole("button", { name: "action" }),
    screen.getByRole("img", { name: "Diagram" }),
  ])
})
