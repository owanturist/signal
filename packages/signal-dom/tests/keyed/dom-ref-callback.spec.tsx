import { keyed } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  const work = () => {
    log.push(keyed("node", () => <p />).key)
  }

  const Content = () => <p ref={work} />

  const { unmount } = render(<Content />)

  expect(log).toStrictEqual(["node"])

  unmount()

  expect(log).toStrictEqual(["node", "node"])
})
