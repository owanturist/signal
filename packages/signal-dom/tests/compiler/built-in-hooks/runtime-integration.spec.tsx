import { Signal } from "@owanturist/signal"
import { use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

it("preserves refs and effect dependencies supplied through spread arguments", async () => {
  const log: Array<number> = []

  const user = userEvent.setup()
  const tick = Signal(0)
  const initial = [() => Signal(1)] as const

  const App = () => {
    const value = use(tick)
    const count = useRef(...initial)
    const effect = [
      () => {
        log.push(value)
      },
      [value],
    ] as const

    useEffect(...effect)

    return (
      <button type="button" onClick={() => count.write(2)}>
        {use(count)}
      </button>
    )
  }

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual([0])

  await user.click(screen.getByRole("button", { name: "1" }))

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([0])

  act(() => {
    tick.write(1)
  })

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([0, 1])

  unmount()
})
