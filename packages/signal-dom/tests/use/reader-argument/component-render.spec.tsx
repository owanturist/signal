import { type Monitor, Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { render, text } from "../../helpers"

it("supplies a reactive monitor and tracks every source read", ({ monitor }) => {
  const log: Array<number> = []

  const first = Signal(1)
  const second = Signal(2)
  const sum = {
    read: (monitor: Monitor) => first.read(monitor) + second.read(monitor),
  }

  const App = () => {
    const value = use((current) => {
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

it("propagates reader failures and restores the outside monitor", ({ monitor }) => {
  const failure = new Error("reader failed")

  const Content = () =>
    use(() => {
      throw failure
    })

  expect(() => render(<Content />)).toThrow(failure)
  expect(use((current) => current)).toBe(monitor)
})
