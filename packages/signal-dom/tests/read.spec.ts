import { type Monitor, Signal } from "@owanturist/signal"
import { button, component, div, mount, read } from "@owanturist/signal-dom"

import { click, text } from "./helpers"

it("reads current signal values outside reactive work", () => {
  const source = Signal(1)

  expect(read(source)).toBe(1)
  expectTypeOf(read(source)).toEqualTypeOf<number>()

  source.write(2)

  expect(read(source)).toBe(2)
})

it("supplies the untracked monitor to a reader outside reactive work", ({ monitor }) => {
  const first = Signal(1)
  const second = Signal(2)
  const sum = (monitor: Monitor) => first.read(monitor) + second.read(monitor)

  expect(read((current) => current)).toBe(monitor)
  expect(read(sum)).toBe(3)
  expectTypeOf(read(sum)).toEqualTypeOf<number>()

  first.write(3)
  second.write(4)

  expect(read(sum)).toBe(7)
})

it("tracks custom readers and multiple signals during render", ({ monitor }) => {
  const log: Array<number> = []

  const first = Signal(1)
  const second = Signal(2)
  const sum = {
    read: (monitor: Monitor) => first.read(monitor) + second.read(monitor),
  }

  const App = component(() => {
    const value = read((current) => {
      expect(current).not.toBe(monitor)

      return sum.read(current)
    })

    log.push(value)

    return div({}, [value])
  })

  const root = mount(App())

  expect(text(root)).toBe("3")
  expect(log).toStrictEqual([3])

  first.write(3)
  root.flush()

  expect(text(root)).toBe("5")
  expect(log).toStrictEqual([3, 5])

  second.write(4)
  root.flush()

  expect(text(root)).toBe("7")
  expect(log).toStrictEqual([3, 5, 7])

  root.unmount()
})

it("reads in event handlers without subscribing the component", ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)

  const App = component(() => {
    log.push("render")

    return button(
      {
        onClick: () => {
          expect(read((current) => current)).toBe(monitor)
          log.push(`click:${read(source)}`)
        },
      },
      ["read"],
    )
  })

  const root = mount(App())

  expect(text(root)).toBe("read")
  expect(log).toStrictEqual(["render"])

  click(root, "read")

  expect(log).toStrictEqual(["render", "click:1"])

  source.write(2)
  root.flush()

  expect(log).toStrictEqual(["render", "click:1"])

  click(root, "read")

  expect(log).toStrictEqual(["render", "click:1", "click:2"])

  root.unmount()
})

it("leaves reads in promises created during render untracked", async ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)
  const tick = Signal(0)

  const App = component(() => {
    log.push(`render:${read(tick)}`)
    Promise.resolve().then(() => {
      expect(read((current) => current)).toBe(monitor)
      log.push(`promise:${read(source)}`)
    })

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render:0"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render:0", "promise:1"])

  source.write(2)
  root.flush()

  expect(log).toStrictEqual(["render:0", "promise:1"])

  tick.write(1)
  root.flush()
  await Promise.resolve()

  expect(log).toStrictEqual(["render:0", "promise:1", "render:1", "promise:2"])

  root.unmount()
})

it("leaves reads in timers created during render untracked", ({ monitor }) => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const source = Signal(1)

  const App = component(() => {
    log.push("render")
    setTimeout(() => {
      expect(read((current) => current)).toBe(monitor)
      log.push(`timer:${read(source)}`)
    }, 0)

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render"])

  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "timer:1"])

  source.write(2)
  root.flush()

  expect(log).toStrictEqual(["render", "timer:1"])

  root.unmount()
  vi.useRealTimers()
})

it("restores the untracked monitor when a render throws", ({ monitor }) => {
  const source = Signal(1)

  const App = component(() => {
    read(source)
    throw new Error("render failed")
  })

  expect(() => mount(App())).toThrow("render failed")
  expect(read((current) => current)).toBe(monitor)
  expect(read(source)).toBe(1)
})
