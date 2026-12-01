import { useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls outside component rendering", async () => {
  const log: Array<string> = []

  let continuation = Promise.resolve()

  const Content = () => {
    continuation = Promise.resolve().then(() => {
      log.push("continuation")
      expect(() => useEffect(() => undefined, [])).toThrow(
        "useEffect can only be called while a component renders",
      )
    })

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  await continuation

  expect(log).toStrictEqual(["continuation"])
})
