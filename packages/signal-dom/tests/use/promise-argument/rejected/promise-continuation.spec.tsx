import { use } from "@owanturist/signal-dom"

import { render } from "../../../helpers"

it("rejects promise access outside component rendering", async () => {
  const log: Array<string> = []

  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: new Error("request failed"),
  })

  let continuation = Promise.resolve()

  const Content = () => {
    continuation = Promise.resolve().then(() => {
      log.push("continuation")
      expect(() => use(promise)).toThrow("use can only be called while a component renders")
    })

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  await continuation

  expect(log).toStrictEqual(["continuation"])
})
