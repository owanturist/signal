// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("coalesces several writes into one render with the final values", () => {
  const first = Signal(0)
  const second = Signal(0)
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return (
      <div>
        {use(first)}
        {use(second)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("00")
  expect(onRender).toHaveBeenCalledOnce()

  act(root, () => {
    first.write(1)
    second.write(2)
    first.write(3)
  })

  expect(text(root)).toBe("32")
  expect(onRender).toHaveBeenCalledTimes(2)
})
