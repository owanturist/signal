import { keyed, useEffect } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  const work = () => {
    log.push(keyed("node", () => <p />).key)
  }

  const Content = () => {
    useEffect(work, [])

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual(["node"])
})
