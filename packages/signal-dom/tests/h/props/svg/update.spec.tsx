import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("updates SVG attributes during a component render", () => {
  const color = Signal("red")

  const App = () => (
    <svg>
      <circle aria-label="Circle" fill={use(color)} />
    </svg>
  )

  const { act } = render(<App />)

  expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("red")

  act(() => {
    color.write("blue")
  })

  expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("blue")
})
