// @vitest-environment node

import { Signal, untracked } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("ignores untracked writes and reads their current value on the next tracked update", () => {
  const log: Array<string> = []

  const tracked = Signal(0)
  const unrelated = Signal(0)

  const App = () => {
    log.push("render")

    return (
      <div>
        {use(tracked)}
        {untracked(unrelated)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("00")
  expect(log).toStrictEqual(["render"])

  act(root, () => {
    unrelated.write(1)
  })

  expect(text(root)).toBe("00")
  expect(log).toStrictEqual(["render"])

  act(root, () => {
    tracked.write(1)
  })

  expect(text(root)).toBe("11")
  expect(log).toStrictEqual(["render", "render"])

  root.unmount()
})
