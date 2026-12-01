import { useRef } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls outside component rendering", () => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const Content = () => {
    setTimeout(() => {
      log.push("timer")
      expect(() => useRef(1)).toThrow("useRef can only be called while a component renders")
    }, 0)

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  vi.runAllTimers()

  expect(log).toStrictEqual(["timer"])

  vi.useRealTimers()
})
