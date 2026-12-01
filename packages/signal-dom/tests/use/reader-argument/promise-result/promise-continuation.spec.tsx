import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"

import { render } from "../../../helpers"

it("returns the promise without unwrapping or instrumenting it", async () => {
  const log: Array<unknown> = []

  const promise = new Promise<string>(() => undefined)
  const source = Signal(promise)
  let completion: Promise<void> | undefined

  const Content = () => {
    completion = Promise.resolve().then(() => {
      log.push(use((monitor) => source.read(monitor)))
    })

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  await completion

  expect(log).toStrictEqual([promise])
  expect(promise).not.toHaveProperty("status")
  expect(promise).not.toHaveProperty("value")
  expect(promise).not.toHaveProperty("reason")
})
