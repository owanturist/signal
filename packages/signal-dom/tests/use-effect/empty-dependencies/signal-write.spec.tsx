// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("tracks reads despite empty dependencies and disconnects on unmount", () => {
  const log: Array<string> = []

  const source = Signal(0)
  const tick = Signal(0)

  const App = () => {
    use(tick)
    log.push("render")
    useEffect(() => {
      const value = use(source)

      log.push(`start:${value}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "start:0"])

  act(root, () => {
    source.write(1)
  })
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1"])

  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1", "render"])

  act(root, () => {
    root.unmount()
    source.write(2)
  })
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1", "render", "stop:1"])
})
