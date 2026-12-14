// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

import { text } from "../helpers"

describe("component-render", () => {
  it("compares dependencies with Object.is", async () => {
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

    await act(root, () => {
      tick.write(1)
    })
    expect(log).toStrictEqual([Number.NaN])

    await act(root, () => {
      value.write(0)
    })
    await act(root, () => {
      value.write(-0)
    })
    expect(log).toStrictEqual([Number.NaN, 0, -0])

    root.unmount()
  })
})

describe("signal-write", () => {
  it.each([
    {
      change: "unrelated component render",
      invalidate: (_label: Signal<string>, tick: Signal<number>) => tick.write(1),
      expected: "a",
    },
    {
      change: "dependency change",
      invalidate: (label: Signal<string>, _tick: Signal<number>) => label.write("b"),
      expected: "b",
    },
  ])(
    "runs once with the latest closure when a signal write coincides with $change",
    async ({ invalidate, expected }) => {
      const log: Array<string> = []

      const label = Signal("a")
      const source = Signal(0)
      const tick = Signal(0)

      const App = () => {
        use(tick)
        const current = use(label)

        useEffect(() => {
          const value = use(source)
          log.push(`start:${current}:${value}`)

          return () => {
            log.push(`stop:${current}:${value}`)
          }
        }, [current])

        return null
      }

      const root = mount(<App />)

      expect(log).toStrictEqual(["start:a:0"])

      await act(root, () => {
        source.write(1)
        invalidate(label, tick)
      })

      expect(log).toStrictEqual(["start:a:0", "stop:a:0", `start:${expected}:1`])

      root.unmount()
    },
  )
})

describe("dependency-change", () => {
  it("re-runs after rendering and cleans up the previous dependency value first", async () => {
    const log: Array<string> = []

    const count = Signal(0)

    const App = () => {
      const value = use(count)

      log.push(`render:${value}`)
      useEffect(() => {
        log.push(`effect:${value}`)

        return () => {
          log.push(`cleanup:${value}`)
        }
      }, [value])

      return <div />
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render:0", "effect:0"])

    await act(root, () => {
      count.write(1)
    })

    expect(log).toStrictEqual(["render:0", "effect:0", "render:1", "cleanup:0", "effect:1"])
  })

  it("reruns when the array grows despite equal existing entries", async () => {
    const log: Array<string> = []

    const dependencies = Signal<ReadonlyArray<number>>([])

    const App = () => {
      const current = use(dependencies)

      useEffect(
        () => {
          const sum = current.reduce((total, value) => total + value, 0)

          log.push(`start:${sum}`)

          return () => {
            log.push(`stop:${sum}`)
          }
        },
        // biome-ignore lint/correctness/useExhaustiveDependencies: deliberately tests a dependency array whose length changes
        current,
      )

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:0"])

    await act(root, () => {
      dependencies.write([1])
    })
    expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

    await act(root, () => {
      dependencies.write([1, 2])
    })
    expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3"])

    root.unmount()
  })

  it("reruns when the array shrinks despite equal remaining entries", async () => {
    const log: Array<string> = []

    const dependencies = Signal([1, 2])

    const App = () => {
      const current = use(dependencies)

      useEffect(
        () => {
          const sum = current.reduce((total, value) => total + value, 0)

          log.push(`start:${sum}`)

          return () => {
            log.push(`stop:${sum}`)
          }
        },
        // biome-ignore lint/correctness/useExhaustiveDependencies: deliberately tests a dependency array whose length changes
        current,
      )

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:3"])

    await act(root, () => {
      dependencies.write([1])
    })
    expect(log).toStrictEqual(["start:3", "stop:3", "start:1"])

    await act(root, () => {
      dependencies.write([])
    })
    expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0"])

    root.unmount()
  })

  it("uses the latest closure when a dependency changes", async () => {
    const log: Array<string> = []

    const label = Signal("a")
    const source = Signal(0)

    const App = () => {
      const current = use(label)
      const value = use(source)

      useEffect(() => {
        log.push(`${current}:${value}`)
      }, [current, value])

      return <div>{current}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("a")
    expect(log).toStrictEqual(["a:0"])

    await act(root, () => {
      label.write("b")
      source.write(1)
    })
    expect(log).toStrictEqual(["a:0", "b:1"])
  })
})

describe("cancellation", () => {
  it("cancels a queued re-run when a later render restores the last-run dependencies", async () => {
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

    await act(root, () => {
      value.write(1)
    })
    expect(log).toStrictEqual([0])

    root.unmount()
  })
})
