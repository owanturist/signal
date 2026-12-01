import { keyed } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../helpers"

it("keys the returned node", async () => {
  const log: Array<unknown> = []

  const user = userEvent.setup()

  const Content = () => (
    <button
      type="button"
      onClick={() => {
        log.push(keyed("node", () => <p />).key)
      }}
    >
      key node
    </button>
  )

  render(<Content />)

  expect(log).toStrictEqual([])

  await user.click(screen.getByRole("button", { name: "key node" }))

  expect(log).toStrictEqual(["node"])
})
