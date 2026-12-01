import { useRef } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls without executing the initializer", async () => {
  const log: Array<string> = []

  let continuation = Promise.resolve()

  const Content = () => {
    continuation = Promise.resolve().then(() => {
      log.push("continuation")
      expect(() =>
        useRef(() => {
          log.push("initializer")
          return 1
        }),
      ).toThrow("useRef can only be called while a component renders")
    })

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  await continuation

  expect(log).toStrictEqual(["continuation"])
})
