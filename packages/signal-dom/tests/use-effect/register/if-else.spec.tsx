// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("starts on activation, retains the active run, and restarts after cleanup", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const tick = Signal(0)

  const App = () => {
    use(tick)

    if (use(active)) {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])
    }

    return <div />
  }

  const root = mount(<App />)
  expect(log).toStrictEqual([])

  act(root, () => {
    active.write(true)
  })
  expect(log).toStrictEqual(["start"])

  // a re-render that still takes the branch keeps the effect running
  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual(["start"])

  act(root, () => {
    active.write(false)
  })
  expect(log).toStrictEqual(["start", "stop"])

  act(root, () => {
    active.write(true)
  })
  expect(log).toStrictEqual(["start", "stop", "start"])
})
