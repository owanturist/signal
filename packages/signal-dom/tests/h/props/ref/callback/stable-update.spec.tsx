import { Signal } from "@owanturist/signal"
import { type Ref, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("does not call an unchanged ref again when the element rerenders", () => {
  const log: Array<HTMLButtonElement | null> = []

  const tick = Signal(0)
  const ref: Ref<HTMLButtonElement> = (element) => {
    log.push(element)
  }

  const App = () => {
    use(tick)

    return (
      <button type="button" ref={ref}>
        ready
      </button>
    )
  }

  const { act } = render(<App />)
  const element = screen.getByRole("button", { name: "ready" })

  expect(log).toStrictEqual([element])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByRole("button", { name: "ready" })).toBe(element)
  expect(log).toStrictEqual([element])
})
