import { keyed, useEffect } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  const Content = () => {
    useEffect(() => {
      log.push(keyed("node", () => <p />).key)
    }, [])

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual(["node"])
})
