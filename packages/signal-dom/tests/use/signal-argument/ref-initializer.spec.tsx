import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("keeps initializer reads untracked and restores render tracking afterwards", ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)
  const tick = Signal(0)

  const App = () => {
    const value = useRef(() => {
      expect(use((current) => current)).toBe(monitor)
      log.push(`init:${use(source)}`)

      return use(source)
    })

    log.push(`render:${use(tick)}`)

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0"])

  act(root, () => {
    source.write(2)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0"])

  act(root, () => {
    tick.write(1)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0", "render:1"])

  root.unmount()
})
