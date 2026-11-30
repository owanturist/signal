// @vitest-environment happy-dom

import { type Monitor, Signal } from "@owanturist/signal"
import { act, mount, read } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "./helpers"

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

  const App = () => {
    const value = read((current) => {
      expect(current).not.toBe(monitor)

      return sum.read(current)
    })

    log.push(value)

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("3")
  expect(log).toStrictEqual([3])

  act(root, () => {
    first.write(3)
  })

  expect(text(root)).toBe("5")
  expect(log).toStrictEqual([3, 5])

  act(root, () => {
    second.write(4)
  })

  expect(text(root)).toBe("7")
  expect(log).toStrictEqual([3, 5, 7])

  root.unmount()
})

it("reads in event handlers without subscribing the component", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const source = Signal(1)

  const App = () => {
    log.push("render")

    return (
      <button
        type="button"
        onClick={() => {
          expect(read((current) => current)).toBe(monitor)
          log.push(`click:${read(source)}`)
        }}
      >
        read
      </button>
    )
  }

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("read")
  expect(log).toStrictEqual(["render"])

  await user.click(screen.getByRole("button", { name: "read" }))

  expect(log).toStrictEqual(["render", "click:1"])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", "click:1"])

  await user.click(screen.getByRole("button", { name: "read" }))

  expect(log).toStrictEqual(["render", "click:1", "click:2"])

  unmount()
})

it("leaves reads in promises created during render untracked", async ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)
  const tick = Signal(0)

  const App = () => {
    log.push(`render:${read(tick)}`)
    Promise.resolve().then(() => {
      expect(read((current) => current)).toBe(monitor)
      log.push(`promise:${read(source)}`)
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

it("leaves reads in timers created during render untracked", ({ monitor }) => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const source = Signal(1)

  const App = () => {
    log.push("render")
    setTimeout(() => {
      expect(read((current) => current)).toBe(monitor)
      log.push(`timer:${read(source)}`)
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

it("restores the untracked monitor when a render throws", ({ monitor }) => {
  const source = Signal(1)

  const App = () => {
    read(source)
    throw new Error("render failed")
  }

  expect(() => mount(<App />)).toThrow("render failed")
  expect(read((current) => current)).toBe(monitor)
  expect(read(source)).toBe(1)
})
