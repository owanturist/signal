// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("restores untracked reads after a throw", ({ monitor }) => {
  const log: Array<number> = []

  const source = Signal(0)

  const App = () => {
    useEffect(() => {
      const value = use(source)

      if (value > 0) {
        throw new Error("effect failed")
      }

      log.push(value)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([0])
  expect(use((current) => current)).toBe(monitor)

  expect(() =>
    act(root, () => {
      source.write(1)
    }),
  ).toThrow("effect failed")
  expect(log).toStrictEqual([0])
  expect(use((current) => current)).toBe(monitor)
  expect(use(source)).toBe(1)

  root.unmount()
})
