import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../../helpers"

it("rejects promise access outside component rendering", () => {
  const log: Array<string> = []

  const promise = new Promise<string>(() => undefined)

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
