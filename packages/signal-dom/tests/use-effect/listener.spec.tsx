// @vitest-environment node

import { Signal, untracked } from "@owanturist/signal"
import { act, keyed, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

import { MISSING_USE_MONITOR_ERROR } from "../fixtures/errors"
import { text } from "../helpers"

const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["tests/use-effect/listener.spec.tsx:600:9","effect"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)

describe("initial", () => {
  it("passes no arguments on initial and signal-driven runs", async () => {
    const log: Array<Array<unknown>> = []

    const source = Signal(0)

    const App = () => {
      useEffect((...args: Array<unknown>) => {
        log.push(args)
        use(source)
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual([[]])

    await act(root, () => {
      source.write(1)
    })

    expect(log).toStrictEqual([[], []])

    root.unmount()
  })

  it("runs after the render commits, children before parents", () => {
    const log: Array<string> = []

    const Child = () => {
      log.push("child render")
      useEffect(() => {
        log.push("child effect")
      }, [])

      return <div />
    }

    const Parent = () => {
      log.push("parent render")
      useEffect(() => {
        log.push("parent effect")
      }, [])

      return (
        <div>
          <Child />
        </div>
      )
    }

    mount(<Parent />)

    expect(log).toStrictEqual(["parent render", "child render", "child effect", "parent effect"])
  })
})

describe("update", () => {
  it("queues a component render when it writes a signal the component reads", async () => {
    const count = Signal(0)

    const App = () => {
      useEffect(() => {
        count.write(1)
      }, [])

      return <div>{use(count)}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("0")

    await act(root)
    expect(text(root)).toBe("1")
  })
})

describe("keyed-reorder", () => {
  it("retains surviving listeners and cleans up only removed items", async () => {
    const log: Array<string> = []

    const items = Signal(["a", "b"])

    function useItem(item: string) {
      useEffect(() => {
        log.push(`start:${item}`)

        return () => {
          log.push(`stop:${item}`)
        }
      }, [item])
    }

    const App = () => {
      for (const item of use(items)) {
        keyed(item, () => {
          useItem(item)
        })
      }

      return null
    }

    const root = mount(<App />)
    expect(log).toStrictEqual(["start:a", "start:b"])

    await act(root, () => {
      items.write(["b", "a"])
    })
    expect(log).toStrictEqual(["start:a", "start:b"])

    await act(root, () => {
      items.write(["b"])
    })
    expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

    root.unmount()
    expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
  })
})

describe("errors", () => {
  it("rejects use without a runtime monitor after a signal-driven listener error", async ({
    monitor,
  }) => {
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

    await expect(
      act(root, () => {
        source.write(1)
      }),
    ).rejects.toThrow(new Error("effect failed"))
    expect(log).toStrictEqual([0])
    expect(source.read(monitor)).toBe(1)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Verify monitor restoration after the listener fails.
    expect(() => use(source)).toThrow(MISSING_USE_MONITOR_ERROR)

    root.unmount()
  })
})

describe("component-render", () => {
  it("ignores writes to explicitly untracked reads", async () => {
    const log: Array<number> = []

    const source = Signal(0)
    const tick = Signal(0)

    const App = () => {
      use(tick)
      useEffect(() => {
        log.push(untracked(source))
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual([0])

    await act(root, () => {
      source.write(1)
    })
    await act(root, () => {
      tick.write(1)
    })
    expect(log).toStrictEqual([0])

    root.unmount()
  })
})

describe("signal-write", () => {
  it("refreshes signal subscriptions on signal-driven re-runs", async () => {
    const log: Array<number> = []

    const first = Signal(0)
    const second = Signal(10)
    const selection = Signal(true)

    const App = () => {
      useEffect(() => {
        const source = use(selection) ? first : second

        log.push(use(source))
      }, [])

      return null
    }

    const root = mount(<App />)
    expect(log).toStrictEqual([0])

    await act(root, () => {
      selection.write(false)
    })
    expect(log).toStrictEqual([0, 10])

    await act(root, () => {
      first.write(1)
    })
    expect(log).toStrictEqual([0, 10])

    await act(root, () => {
      second.write(11)
    })
    expect(log).toStrictEqual([0, 10, 11])

    root.unmount()
  })
})

describe("dependency-change", () => {
  it("replaces signal subscriptions when explicit dependencies select a different source", async () => {
    const log: Array<number> = []

    const first = Signal(0)
    const second = Signal(10)
    const selection = Signal(true)

    const App = () => {
      const source = use(selection) ? first : second

      useEffect(() => {
        log.push(use(source))
      }, [source])

      return null
    }

    const root = mount(<App />)
    expect(log).toStrictEqual([0])

    await act(root, () => {
      selection.write(false)
    })
    expect(log).toStrictEqual([0, 10])

    await act(root, () => {
      first.write(1)
    })
    expect(log).toStrictEqual([0, 10])

    await act(root, () => {
      second.write(11)
    })
    expect(log).toStrictEqual([0, 10, 11])

    root.unmount()
  })
})

describe("cancellation", () => {
  it("skips the rerun when the same write removes its registration", async () => {
    const log: Array<string> = []

    const value = Signal("on")

    const App = () => {
      const current = use(value)

      if (current) {
        useEffect(() => {
          log.push(`start:${use(value)}`)

          return () => {
            log.push("stop")
          }
        }, [])
      }

      return <div />
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:on"])

    await act(root, () => {
      value.write("")
    })

    expect(log).toStrictEqual(["start:on", "stop"])
  })
})

describe("unmount", () => {
  it("cleans the active run and disconnects its signal subscriptions", async () => {
    const log: Array<string> = []

    const source = Signal(0)

    const App = () => {
      useEffect(() => {
        const value = use(source)
        log.push(`start:${value}`)

        return () => {
          log.push(`stop:${value}`)
        }
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:0"])

    await act(root, () => {
      root.unmount()
      source.write(1)
    })

    expect(log).toStrictEqual(["start:0", "stop:0"])
  })
})

describe("queued-first-run", () => {
  it("cancels the first run when a pending render removes its registration", async () => {
    const log: Array<string> = []

    const value = Signal(0)

    const App = () => {
      const current = use(value)

      if (current === 1) {
        value.write(2)
        useEffect(() => {
          log.push("start")

          return () => {
            log.push("stop")
          }
        }, [])
      }

      return <div>{current}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("0")
    expect(log).toStrictEqual([])

    await act(root, () => {
      value.write(1)
    })

    expect(text(root)).toBe("2")
    expect(log).toStrictEqual([])

    root.unmount()
  })
})

describe("queued-rerun", () => {
  it("cancels the rerun and cleans up when a later render removes its registration", async () => {
    const log: Array<string> = []

    const value = Signal(0)

    const App = () => {
      const current = use(value)

      if (current === 1) {
        value.write(2)
      }

      if (current < 2) {
        useEffect(() => {
          log.push(`start:${current}`)

          return () => {
            log.push(`stop:${current}`)
          }
        }, [current])
      }

      return null
    }

    const root = mount(<App />)
    expect(log).toStrictEqual(["start:0"])

    await act(root, () => {
      value.write(1)
    })
    expect(log).toStrictEqual(["start:0", "stop:0"])

    root.unmount()
  })

  it("cancels a pending rerun when the root unmounts", async () => {
    const log: Array<string> = []

    const source = Signal(0)

    const App = () => {
      useEffect(() => {
        const value = use(source)
        log.push(`start:${value}`)

        return () => {
          log.push(`stop:${value}`)
        }
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:0"])

    await act(root, () => {
      source.write(1)
      root.unmount()
    })

    expect(log).toStrictEqual(["start:0", "stop:0"])
  })
})

describe("sibling-hook-change", () => {
  it("keeps the active run when a sibling ref is removed and reintroduced", async () => {
    const log: Array<string> = []

    const hasRef = Signal(true)

    const App = () => {
      if (use(hasRef)) {
        useRef(() => 0)
      }

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start"])

    await act(root, () => {
      hasRef.write(false)
    })

    expect(log).toStrictEqual(["start"])

    await act(root, () => {
      hasRef.write(true)
    })

    expect(log).toStrictEqual(["start"])

    root.unmount()
  })
})

describe("if-else", () => {
  it("disconnects skipped reads and alternates cleanup and no-cleanup returns", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const source = Signal(1)

    const Content = () => {
      useEffect(() => {
        log.push("start")

        if (use(active)) {
          log.push(`read:${use(source)}`)

          return () => {
            log.push("stop")
          }
        }

        return undefined
      }, [])

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual(["start", "read:1"])

    await act(root, () => active.write(false))

    expect(log).toStrictEqual(["start", "read:1", "stop", "start"])

    await act(root, () => source.write(2))

    expect(log).toStrictEqual(["start", "read:1", "stop", "start"])

    await act(root, () => active.write(true))

    expect(log).toStrictEqual(["start", "read:1", "stop", "start", "start", "read:2"])

    root.unmount()
  })
})

describe("early-return", () => {
  it("cleans the previous run before returning early and retains no skipped work", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const source = Signal(1)

    const Content = () => {
      useEffect(() => {
        log.push("start")

        if (!use(active)) {
          return
        }

        const value = use(source)
        log.push(`read:${value}`)

        return () => {
          log.push(`stop:${value}`)
        }
      }, [])

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual(["start", "read:1"])

    await act(root, () => active.write(false))

    expect(log).toStrictEqual(["start", "read:1", "stop:1", "start"])

    await act(root, () => source.write(2))

    expect(log).toStrictEqual(["start", "read:1", "stop:1", "start"])

    root.unmount()

    expect(log).toStrictEqual(["start", "read:1", "stop:1", "start"])
  })
})

describe("unkeyed-loop", () => {
  it("never starts listeners from a rejected duplicate registration", () => {
    const log: Array<string> = []

    const Content = () => {
      for (const _value of [1, 2]) {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Trigger a duplicate hook registration in an unkeyed loop.
        useEffect(() => {
          log.push("start")
        }, [])
      }

      return null
    }

    expect(() => mount(<Content />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
    expect(log).toStrictEqual([])
  })

  it("tracks loop sources and disconnects dependencies removed from the loop", async () => {
    const log: Array<unknown> = []

    const first = Signal(1)
    const second = Signal(2)
    const sources = Signal([first, second])

    const Content = () => {
      log.push("render")
      useEffect(() => {
        let sum = 0

        for (const source of use(sources)) {
          sum += use(source)
        }

        log.push(sum)
      }, [])

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual(["render", 3])

    await act(root, () => sources.write([second]))

    expect(log).toStrictEqual(["render", 3, 2])

    await act(root, () => first.write(10))

    expect(log).toStrictEqual(["render", 3, 2])

    await act(root, () => second.write(3))

    expect(log).toStrictEqual(["render", 3, 2, 3])

    await act(root, () => sources.write([second, first]))

    expect(log).toStrictEqual(["render", 3, 2, 3, 13])

    await act(root, () => first.write(20))

    expect(log).toStrictEqual(["render", 3, 2, 3, 13, 23])

    root.unmount()
  })
})

describe("keyed-loop", () => {
  it("restarts only the listener conditionally reactivated within a retained item", async () => {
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
            useEffect(() => {
              log.push(item.id)
            }, [])
          }
        })
      }

      return null
    }

    const root = mount(<Content />)

    expect(log).toStrictEqual(["first", "second"])

    await act(root, () => active.write(false))

    expect(log).toStrictEqual(["first", "second"])

    await act(root, () => active.write(true))

    expect(log).toStrictEqual(["first", "second", "first"])

    root.unmount()
  })
})
