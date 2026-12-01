// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("leaves reads in promises created during render untracked", async ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)
  const tick = Signal(0)

  const App = () => {
    log.push(`render:${use(tick)}`)
    Promise.resolve().then(() => {
      expect(use((current) => current)).toBe(monitor)
      log.push(`promise:${use(source)}`)
    })

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render:0"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render:0", "promise:1"])

  act(root, () => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render:0", "promise:1"])

  act(root, () => {
    tick.write(1)
  })
  await Promise.resolve()

  expect(log).toStrictEqual(["render:0", "promise:1", "render:1", "promise:2"])

  root.unmount()
})

it("keeps reads after await untracked while synchronous reads subscribe", async ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(0)
  const later = Signal(10)
  const readLater = async () => {
    await Promise.resolve()
    expect(use((current) => current)).toBe(monitor)
    log.push(`later:${use(later)}`)
  }

  const App = () => {
    log.push("render")
    useEffect(() => {
      log.push(`effect:${use(source)}`)
      readLater()
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "effect:0"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render", "effect:0", "later:10"])

  act(root, () => {
    later.write(11)
  })

  expect(log).toStrictEqual(["render", "effect:0", "later:10"])

  act(root, () => {
    source.write(1)
  })

  expect(log).toStrictEqual(["render", "effect:0", "later:10", "effect:1"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render", "effect:0", "later:10", "effect:1", "later:11"])

  root.unmount()
})
