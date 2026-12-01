// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("compares dependencies with Object.is", () => {
  const log: Array<number> = []

  const value = Signal(Number.NaN)
  const tick = Signal(0)

  const App = () => {
    use(tick)

    const current = use(value)

    useEffect(() => {
      log.push(current)
    }, [current])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([Number.NaN])

  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual([Number.NaN])

  act(root, () => {
    value.write(0)
  })
  act(root, () => {
    value.write(-0)
  })
  expect(log).toStrictEqual([Number.NaN, 0, -0])

  root.unmount()
})
