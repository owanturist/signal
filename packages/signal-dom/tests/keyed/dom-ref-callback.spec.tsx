import { keyed } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  const Content = () => (
    <p
      ref={() => {
        log.push(keyed("node", () => <p />).key)
      }}
    />
  )

  const { unmount } = render(<Content />)

  expect(log).toStrictEqual(["node"])

  unmount()

  expect(log).toStrictEqual(["node", "node"])
})
