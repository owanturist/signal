// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("leaves reads in timers created during render untracked", ({ monitor }) => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const source = Signal(1)

  const App = () => {
    log.push("render")
    setTimeout(() => {
      expect(use((current) => current)).toBe(monitor)
      log.push(`timer:${use(source)}`)
    }, 0)

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render"])

  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "timer:1"])

  act(root, () => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", "timer:1"])

  root.unmount()
  vi.useRealTimers()
})

it("keeps reads in timers untracked while synchronous reads subscribe", ({ monitor }) => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const source = Signal(0)
  const later = Signal(10)

  const App = () => {
    log.push("render")
    useEffect(() => {
      log.push(`effect:${use(source)}`)

      const timer = setTimeout(() => {
        expect(use((current) => current)).toBe(monitor)
        log.push(`timer:${use(later)}`)
      }, 0)

      return () => clearTimeout(timer)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "effect:0"])

  act(root, () => {
    later.write(11)
  })
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11"])

  act(root, () => {
    later.write(12)
  })
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11"])

  act(root, () => {
    source.write(1)
  })

  expect(log).toStrictEqual(["render", "effect:0", "timer:11", "effect:1"])

  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11", "effect:1", "timer:12"])

  root.unmount()
  vi.useRealTimers()
})
