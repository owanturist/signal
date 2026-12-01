import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"

import { render } from "../../../helpers"

it("returns the promise without unwrapping or instrumenting it", () => {
  const log: Array<unknown> = []

  const promise = new Promise<string>(() => undefined)
  const source = Signal(promise)
  vi.useFakeTimers()

  const Content = () => {
    setTimeout(() => {
      log.push(use((monitor) => source.read(monitor)))
    }, 0)

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  vi.runAllTimers()

  expect(log).toStrictEqual([promise])
  expect(promise).not.toHaveProperty("status")
  expect(promise).not.toHaveProperty("value")
  expect(promise).not.toHaveProperty("reason")

  vi.useRealTimers()
})
