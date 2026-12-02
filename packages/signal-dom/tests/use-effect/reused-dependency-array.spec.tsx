import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../helpers"

describe("component-render", () => {
  it("detects a mutation of the same dependency array", () => {
    const log: Array<number> = []

    const tick = Signal(0)
    const dependencies = [0]

    const App = () => {
      const current = use(tick)

      useEffect(
        () => {
          log.push(current)
        },
        // biome-ignore lint/correctness/useExhaustiveDependencies: verifies dependency array reuse and mode changes
        dependencies,
      )

      return null
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual([0])

    act(() => {
      dependencies[0] = 1
      tick.write(1)
    })

    expect(log).toStrictEqual([0, 1])

    act(() => tick.write(2))

    expect(log).toStrictEqual([0, 1])
  })
})

describe("dependency-change", () => {
  it("compares a reused array with the last executed snapshot", () => {
    const log: Array<number | undefined> = []

    const tick = Signal(0)
    const dependencies = [0]

    const App = () => {
      use(tick)
      useEffect(
        () => {
          log.push(dependencies[0])
        },
        // biome-ignore lint/correctness/useExhaustiveDependencies: verifies dependency array reuse and mode changes
        dependencies,
      )

      return null
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual([0])

    act(() => {
      dependencies.push(1)
      tick.write(1)
    })

    expect(log).toStrictEqual([0, 0])

    act(() => {
      dependencies[0] = 2
      dependencies.pop()
      tick.write(2)
    })

    expect(log).toStrictEqual([0, 0, 2])
  })
})
