import { keyed, useEffect } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  const Content = () => {
    useEffect(
      () => () => {
        log.push(keyed("cleanup", () => <p />).key)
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
