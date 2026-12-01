// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("keeps the active run after an unrelated component render", () => {
  const log: Array<string> = []

  const tick = Signal(0)

  const App = () => {
    use(tick)
    log.push("render")
    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "start"])

  act(root, () => {
    tick.write(1)
  })

  expect(log).toStrictEqual(["render", "start", "render"])

  root.unmount()
})
