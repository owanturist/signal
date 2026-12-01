// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("cancels a queued re-run when a later render restores the last-run dependencies", () => {
  const log: Array<number> = []

  const value = Signal(0)

  const App = () => {
    const current = use(value)

    if (current === 1) {
      value.write(0)
    }

    useEffect(() => {
      log.push(current)
    }, [current])

    return null
  }

  const root = mount(<App />)
  expect(log).toStrictEqual([0])

  act(root, () => {
    value.write(1)
  })
  expect(log).toStrictEqual([0])

  root.unmount()
})
