import { keyed, lazy } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  const Ready = () => null

  const Content = lazy(() => {
    log.push(keyed("node", () => <Ready />).key)

    const module = { default: Ready }
    return Object.assign(Promise.resolve(module), { status: "fulfilled", value: module })
  })

  render(<Content />)

  expect(log).toStrictEqual(["node"])
})
