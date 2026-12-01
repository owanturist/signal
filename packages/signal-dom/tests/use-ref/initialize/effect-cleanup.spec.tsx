import { useEffect, useRef } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls without executing the initializer", () => {
  const log: Array<string> = []

  const Content = () => {
    useEffect(
      () => () => {
        log.push("cleanup")
        expect(() =>
          useRef(() => {
            log.push("initializer")
            return 1
          }),
        ).toThrow("useRef can only be called while a component renders")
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
