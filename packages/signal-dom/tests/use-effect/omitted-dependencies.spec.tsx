// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

describe("component-render", () => {
  it("runs after every render with the current closure", async () => {
    const log: Array<number> = []

    const tick = Signal(0)

    const App = () => {
      const value = use(tick)

      useEffect(() => {
        log.push(value)
      })

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual([0])

    await act(root, () => {
      tick.write(1)
    })

    expect(log).toStrictEqual([0, 1])

    root.unmount()
  })
})
