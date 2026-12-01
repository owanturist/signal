import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("propagates the rejection and allows later actions", async () => {
  const log: Array<string> = []

  const failure = new Error("action failed")
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const fail = () => {
    log.push("action")
    throw failure
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual([])

  await expect(act(root, async () => fail())).rejects.toBe(failure)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["action"])

  act(root, () => {
    count.write(1)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["action"])

  root.unmount()
})
