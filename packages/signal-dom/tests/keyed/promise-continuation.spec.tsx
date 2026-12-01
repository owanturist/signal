import { keyed } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", async () => {
  const log: Array<unknown> = []

  let completion: Promise<void> | undefined
  const work = () => {
    log.push(keyed("node", () => <p />).key)
  }

  const Content = () => {
    completion = Promise.resolve().then(work)

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  await completion

  expect(log).toStrictEqual(["node"])
})
