import { useRef } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls without executing the initializer", () => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const Content = () => {
    setTimeout(() => {
      log.push("timer")
      expect(() =>
        useRef(() => {
          log.push("initializer")
          return 1
        }),
      ).toThrow("useRef can only be called while a component renders")
    }, 0)

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  vi.runAllTimers()

  expect(log).toStrictEqual(["timer"])

  vi.useRealTimers()
})
