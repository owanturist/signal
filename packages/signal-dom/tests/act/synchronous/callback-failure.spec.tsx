import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("propagates the error and allows later actions", () => {
  const log: Array<string> = []

  const failure = new Error("action failed")
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual([])

  expect(() =>
    act(root, () => {
      log.push("action")
      throw failure
    }),
  ).toThrow(failure)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["action"])

  act(root, () => {
    count.write(1)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["action"])

  root.unmount()
})
