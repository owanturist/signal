// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, keyed, mount, use, useEffect } from "@owanturist/signal-dom"

const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["tests/use-effect/cleanup.spec.tsx:207:9","effect"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)

describe("update", () => {
  it("keeps cleanup reads untracked on rerun", async ({ monitor }) => {
    const log: Array<string> = []

    const source = Signal(0)
    const cleanupSource = Signal(10)

    const App = () => {
      log.push("render")
      useEffect(() => {
        log.push(`start:${use(source)}`)

        return () => {
          expect(use((current) => current)).toBe(monitor)
          log.push(`stop:${use(cleanupSource)}`)
        }
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render", "start:0"])

    await act(root, () => {
      source.write(1)
    })

    expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

    await act(root, () => {
      cleanupSource.write(11)
    })

    expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

    root.unmount()
  })
})

describe("unmount", () => {
  it("reads the latest value with the untracked monitor during final cleanup", async ({
    monitor,
  }) => {
    const log: Array<number> = []

    const source = Signal(10)

    const App = () => {
      useEffect(
        () => () => {
          expect(use((current) => current)).toBe(monitor)
          log.push(use(source))
        },
        [],
      )

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual([])

    await act(root, () => {
      source.write(11)
    })

    expect(log).toStrictEqual([])

    root.unmount()

    expect(log).toStrictEqual([11])
  })
})

describe("if-else", () => {
  it("executes only the selected cleanup branch with current untracked values", async ({
    monitor,
  }) => {
    const log: Array<string> = []

    const tick = Signal(0)
    const selected = Signal(true)
    const first = Signal(1)
    const second = Signal(2)

    const Content = () => {
      log.push("render")
      useEffect(() => {
        use(tick)

        return () => {
          expect(use((current) => current)).toBe(monitor)

          if (use(selected)) {
            log.push(`first:${use(first)}`)
          } else {
            log.push(`second:${use(second)}`)
          }
        }
      }, [])

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual(["render"])

    await act(root, () => tick.write(1))

    expect(log).toStrictEqual(["render", "first:1"])

    await act(root, () => {
      selected.write(false)
      first.write(10)
      second.write(20)
    })

    expect(log).toStrictEqual(["render", "first:1"])

    await act(root, () => tick.write(2))

    expect(log).toStrictEqual(["render", "first:1", "second:20"])

    await act(root, () => second.write(30))

    expect(log).toStrictEqual(["render", "first:1", "second:20"])

    root.unmount()

    expect(log).toStrictEqual(["render", "first:1", "second:20", "second:30"])
  })
})

describe("early-return", () => {
  it("skips cleanup work without subscribing or preventing the replacement listener", async ({
    monitor,
  }) => {
    const log: Array<string> = []

    const tick = Signal(0)
    const active = Signal(false)
    const source = Signal(1)

    const Content = () => {
      log.push("render")
      useEffect(() => {
        log.push(`start:${use(tick)}`)

        return () => {
          expect(use((current) => current)).toBe(monitor)

          if (!use(active)) {
            log.push("skip")
            return
          }

          log.push(`stop:${use(source)}`)
        }
      }, [])

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual(["render", "start:0"])

    await act(root, () => tick.write(1))

    expect(log).toStrictEqual(["render", "start:0", "skip", "start:1"])

    await act(root, () => {
      active.write(true)
      source.write(2)
    })

    expect(log).toStrictEqual(["render", "start:0", "skip", "start:1"])

    await act(root, () => tick.write(2))

    expect(log).toStrictEqual(["render", "start:0", "skip", "start:1", "stop:2", "start:2"])

    root.unmount()
  })
})

describe("unkeyed-loop", () => {
  it("never creates cleanup work from a rejected duplicate registration", () => {
    const log: Array<string> = []

    const Content = () => {
      for (const _value of [1, 2]) {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Trigger a duplicate hook registration in an unkeyed loop.
        useEffect(
          () => () => {
            log.push("stop")
          },
          [],
        )
      }

      return null
    }

    expect(() => mount(<Content />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
    expect(log).toStrictEqual([])
  })

  it("keeps repeated cleanup reads untracked and does not repeat work after disposal", async () => {
    const log: Array<unknown> = []

    const tick = Signal(0)
    const first = Signal(1)
    const second = Signal(2)
    const sources = Signal([first, second])

    const Content = () => {
      log.push("render")
      useEffect(() => {
        use(tick)

        return () => {
          for (const source of use(sources)) {
            log.push(use(source))
          }
        }
      }, [])

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual(["render"])

    await act(root, () => {
      first.write(10)
      second.write(20)
      sources.write([second, first])
    })

    expect(log).toStrictEqual(["render"])

    await act(root, () => tick.write(1))

    expect(log).toStrictEqual(["render", 20, 10])

    await act(root, () => first.write(11))

    expect(log).toStrictEqual(["render", 20, 10])

    root.unmount()

    expect(log).toStrictEqual(["render", 20, 10, 20, 11])

    root.unmount()

    expect(log).toStrictEqual(["render", 20, 10, 20, 11])
  })
})

describe("keyed-loop", () => {
  it("cleans only the conditionally omitted hook inside a retained item", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const items = [
      { id: "first", active },
      { id: "second", active: Signal(true) },
    ]

    const Content = () => {
      for (const item of items) {
        keyed(item.id, () => {
          if (use(item.active)) {
            useEffect(
              () => () => {
                log.push(item.id)
              },
              [],
            )
          }
        })
      }

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual([])

    await act(root, () => active.write(false))

    expect(log).toStrictEqual(["first"])

    await act(root, () => active.write(true))

    expect(log).toStrictEqual(["first"])

    await act(root, () => active.write(false))

    expect(log).toStrictEqual(["first", "first"])

    root.unmount()
  })
})
