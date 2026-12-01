// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("combines signal and dependency triggers into one re-run with the latest closure", () => {
  const log: Array<string> = []

  const label = Signal("a")
  const source = Signal(0)
  const tick = Signal(0)

  const App = () => {
    const current = use(label)

    useEffect(() => {
      const value = use(source)

      log.push(`start:${current}:${value}`)

      return () => {
        log.push(`stop:${current}:${value}`)
      }
    }, [current])

    return use(tick)
  }

  const root = mount(<App />)
  expect(log).toStrictEqual(["start:a:0"])

  // an unrelated render must not cancel a pending signal-driven re-run
  act(root, () => {
    source.write(1)
    tick.write(1)
  })
  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1"])

  // a dependency change alone also re-runs the effect
  act(root, () => {
    label.write("b")
  })
  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1", "stop:a:1", "start:b:1"])

  log.length = 0
  act(root, () => {
    source.write(2)
    label.write("c")
  })
  expect(log).toStrictEqual(["stop:b:1", "start:c:2"])

  root.unmount()
})
