import { Signal } from "@owanturist/signal"

import { readReader } from "../../../fixtures/uncompiled"
import { render } from "../../../helpers"

it("returns the promise without unwrapping or instrumenting it", () => {
  const log: Array<unknown> = []

  const promise = new Promise<string>(() => undefined)
  const source = Signal(promise)

  const read = () => {
    log.push(readReader((monitor) => source.read(monitor)))
  }

  const Content = () => {
    read()

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([promise])
  expect(promise).not.toHaveProperty("status")
  expect(promise).not.toHaveProperty("value")
  expect(promise).not.toHaveProperty("reason")
})
