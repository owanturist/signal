import { keyed } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  vi.useFakeTimers()
  const work = () => {
    log.push(keyed("node", () => <p />).key)
  }

  const Content = () => {
    setTimeout(work, 0)

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual([])

  vi.runAllTimers()

  expect(log).toStrictEqual(["node"])

  vi.useRealTimers()
})
