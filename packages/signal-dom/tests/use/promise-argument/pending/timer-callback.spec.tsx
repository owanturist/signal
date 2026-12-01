import { use } from "@owanturist/signal-dom"

import { render } from "../../../helpers"

it("rejects promise access outside component rendering", () => {
  const log: Array<string> = []

  const promise = new Promise<string>(() => undefined)

  vi.useFakeTimers()

  const Content = () => {
    setTimeout(() => {
      log.push("timer")
      expect(() => use(promise)).toThrow("use can only be called while a component renders")
    }, 0)

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  vi.runAllTimers()

  expect(log).toStrictEqual(["timer"])

  vi.useRealTimers()
})
