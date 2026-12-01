import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../../helpers"

it("rejects promise access outside component rendering", () => {
  const log: Array<string> = []

  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: new Error("request failed"),
  })

  const Content = () => {
    useEffect(
      () => () => {
        log.push("cleanup")
        expect(() => use(promise)).toThrow("use can only be called while a component renders")
      },
      [],
    )

    return null
  }

  const { unmount } = render(<Content />)

  expect(log).toStrictEqual([])

  unmount()

  expect(log).toStrictEqual(["cleanup"])
})
