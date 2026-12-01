import type { ReadableSignal } from "@owanturist/signal"
import { type Child, keyed } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("keys the returned node", () => {
  const log: Array<unknown> = []

  const readable: ReadableSignal<Child> = {
    read() {
      const node = keyed("node", () => <p />)
      log.push(node.key)

      return node
    },
  }

  render(readable)

  expect(log).toStrictEqual(["node"])
})
