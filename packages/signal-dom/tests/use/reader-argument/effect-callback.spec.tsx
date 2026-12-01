// @vitest-environment node

import { type Monitor, Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("tracks every source read without subscribing the component", ({ monitor }) => {
  const log: Array<string> = []

  const first = Signal(1)
  const second = Signal(2)
  const sum = (monitor: Monitor) => first.read(monitor) + second.read(monitor)

  const App = () => {
    log.push("render")
    useEffect(() => {
      expect(use((current) => current)).not.toBe(monitor)
      log.push(`effect:${use(sum)}`)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "effect:3"])

  act(root, () => {
    first.write(3)
  })

  expect(log).toStrictEqual(["render", "effect:3", "effect:5"])

  act(root, () => {
    second.write(4)
  })

  expect(log).toStrictEqual(["render", "effect:3", "effect:5", "effect:7"])

  root.unmount()
})

it("propagates reader failures and restores the outside monitor", ({ monitor }) => {
  const failure = new Error("reader failed")

  const Content = () => {
    useEffect(() => {
      use(() => {
        throw failure
      })
    }, [])

    return null
  }

  expect(() => mount(<Content />)).toThrow(failure)
  expect(use((current) => current)).toBe(monitor)
})
