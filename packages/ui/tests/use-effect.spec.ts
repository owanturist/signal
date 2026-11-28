import { type Monitor, Signal, untracked } from "@owanturist/signal"

import { component, div, key, mount, read, useEffect, useRef } from "../src"

import { text } from "./helpers"

it("calls its listener without arguments on initial and signal-driven runs", () => {
  const log: Array<Array<unknown>> = []

  const source = Signal(0)

  const App = component(() => {
    useEffect(
      (...args: Array<unknown>) => {
        log.push(args)
        read(source)
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual([[]])

  source.write(1)
  root.flush()

  expect(log).toStrictEqual([[], []])

  root.unmount()
})

it("tracks custom readers and multiple signals through its own monitor", ({ monitor }) => {
  const log: Array<string> = []

  const first = Signal(1)
  const second = Signal(2)
  const sum = (monitor: Monitor) => first.read(monitor) + second.read(monitor)

  const App = component(() => {
    log.push("render")
    useEffect(
      () => {
        expect(read((current) => current)).not.toBe(monitor)
        log.push(`effect:${read(sum)}`)
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render", "effect:3"])

  first.write(3)
  root.flush()

  expect(log).toStrictEqual(["render", "effect:3", "effect:5"])

  second.write(4)
  root.flush()

  expect(log).toStrictEqual(["render", "effect:3", "effect:5", "effect:7"])

  root.unmount()
})

it("keeps cleanup reads untracked", ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(0)
  const cleanupSource = Signal(10)

  const App = component(() => {
    log.push("render")
    useEffect(
      () => {
        log.push(`start:${read(source)}`)

        return () => {
          expect(read((current) => current)).toBe(monitor)
          log.push(`stop:${read(cleanupSource)}`)
        }
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render", "start:0"])

  source.write(1)
  root.flush()

  expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

  cleanupSource.write(11)
  root.flush()

  expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

  root.unmount()

  expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1", "stop:11"])
})

it("restores its monitor after mounting another root", () => {
  const log: Array<string> = []

  const inner = Signal(0)
  const outer = Signal(10)

  const Inner = component(() => {
    log.push(`inner:${read(inner)}`)

    return null
  })

  const App = component(() => {
    log.push("render")
    useEffect(
      () => {
        const nested = mount(Inner())

        log.push(`outer:${read(outer)}`)

        return () => nested.unmount()
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render", "inner:0", "outer:10"])

  outer.write(11)
  root.flush()

  expect(log).toStrictEqual(["render", "inner:0", "outer:10", "inner:0", "outer:11"])

  root.unmount()
})

it("restores the untracked monitor when an effect throws", ({ monitor }) => {
  const log: Array<number> = []

  const source = Signal(0)

  const App = component(() => {
    useEffect(
      () => {
        const value = read(source)

        if (value > 0) {
          throw new Error("effect failed")
        }

        log.push(value)
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual([0])
  expect(read((current) => current)).toBe(monitor)

  source.write(1)

  expect(() => root.flush()).toThrow("effect failed")
  expect(log).toStrictEqual([0])
  expect(read((current) => current)).toBe(monitor)
  expect(read(source)).toBe(1)

  root.unmount()
})

it("keeps reads after await untracked while synchronous reads subscribe", async ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(0)
  const later = Signal(10)
  const readLater = async () => {
    await Promise.resolve()
    expect(read((current) => current)).toBe(monitor)
    log.push(`later:${read(later)}`)
  }

  const App = component(() => {
    log.push("render")
    useEffect(
      () => {
        log.push(`effect:${read(source)}`)
        readLater()
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render", "effect:0"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render", "effect:0", "later:10"])

  later.write(11)
  root.flush()

  expect(log).toStrictEqual(["render", "effect:0", "later:10"])

  source.write(1)
  root.flush()

  expect(log).toStrictEqual(["render", "effect:0", "later:10", "effect:1"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render", "effect:0", "later:10", "effect:1", "later:11"])

  root.unmount()
})

it("keeps reads in timers untracked while synchronous reads subscribe", ({ monitor }) => {
  const log: Array<string> = []

  vi.useFakeTimers()

  const source = Signal(0)
  const later = Signal(10)

  const App = component(() => {
    log.push("render")
    useEffect(
      () => {
        log.push(`effect:${read(source)}`)

        const timer = setTimeout(() => {
          expect(read((current) => current)).toBe(monitor)
          log.push(`timer:${read(later)}`)
        }, 0)

        return () => clearTimeout(timer)
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render", "effect:0"])

  later.write(11)
  root.flush()
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11"])

  later.write(12)
  root.flush()
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11"])

  source.write(1)
  root.flush()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11", "effect:1"])

  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11", "effect:1", "timer:12"])

  root.unmount()
  vi.useRealTimers()
})

it("runs after the render commits, children before parents", () => {
  const log: Array<string> = []

  const Child = component(() => {
    log.push("child render")
    useEffect(
      () => {
        log.push("child effect")
      },
      [],
      "effect",
    )

    return div({}, [])
  })

  const Parent = component(() => {
    log.push("parent render")
    useEffect(
      () => {
        log.push("parent effect")
      },
      [],
      "effect",
    )

    return div({}, [Child()])
  })

  mount(Parent())

  expect(log).toStrictEqual(["parent render", "child render", "child effect", "parent effect"])
})

it("lives while its branch renders", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const tick = Signal(0)

  const App = component(() => {
    read(tick)

    if (read(active)) {
      useEffect(
        () => {
          log.push("start")

          return () => {
            log.push("stop")
          }
        },
        [],
        "effect",
      )
    }

    return div({}, [])
  })

  const root = mount(App())
  expect(log).toStrictEqual([])

  active.write(true)
  root.flush()
  expect(log).toStrictEqual(["start"])

  // a re-render that still takes the branch keeps the effect running
  tick.write(1)
  root.flush()
  expect(log).toStrictEqual(["start"])

  active.write(false)
  root.flush()
  expect(log).toStrictEqual(["start", "stop"])

  active.write(true)
  root.flush()
  expect(log).toStrictEqual(["start", "stop", "start"])
})

it("cleans up when an early return skips it and starts fresh when called again", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const source = Signal(0)

  const App = component(() => {
    if (!read(active)) {
      return div({}, ["closed"])
    }

    useEffect(
      () => {
        const value = read(source)

        log.push(`start:${value}`)

        return () => {
          log.push(`stop:${value}`)
        }
      },
      [],
      "effect",
    )

    return div({}, ["open"])
  })

  const root = mount(App())

  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual([])

  active.write(true)
  root.flush()
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0"])

  // no committed render skips the effect during a batched close/reopen
  active.write(false)
  active.write(true)
  root.flush()
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0"])

  active.write(false)
  root.flush()
  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual(["start:0", "stop:0"])

  // cleanup also disconnects the effect's signal subscriptions
  source.write(1)
  root.flush()
  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual(["start:0", "stop:0"])

  active.write(true)
  root.flush()
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

  root.unmount()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1"])
})

it("re-runs when a dependency changes, with the latest closure", () => {
  const log: Array<string> = []

  const label = Signal("a")
  const source = Signal(0)
  const tick = Signal(0)

  const App = component(() => {
    read(tick)

    const current = read(label)
    const value = read(source)

    useEffect(
      () => {
        log.push(`${current}:${value}`)
      },
      [current, value],
      "effect",
    )

    return div({}, [current])
  })

  const root = mount(App())

  expect(text(root)).toBe("a")
  expect(log).toStrictEqual(["a:0"])

  // an unrelated render leaves the dependencies unchanged
  tick.write(1)
  root.flush()
  expect(text(root)).toBe("a")
  expect(log).toStrictEqual(["a:0"])

  // the changed dependency runs the latest render's closure
  label.write("b")
  source.write(1)
  root.flush()
  expect(log).toStrictEqual(["a:0", "b:1"])
})

it("re-runs after rendering and cleans up the previous dependency value first", () => {
  const log: Array<string> = []

  const count = Signal(0)

  const App = component(() => {
    const value = read(count)

    log.push(`render:${value}`)
    useEffect(
      () => {
        log.push(`effect:${value}`)

        return () => {
          log.push(`cleanup:${value}`)
        }
      },
      [value],
      "effect",
    )

    return div({}, [])
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render:0", "effect:0"])

  count.write(1)
  root.flush()

  expect(log).toStrictEqual(["render:0", "effect:0", "render:1", "cleanup:0", "effect:1"])
})

it("does not re-run when the same write makes the render drop it", () => {
  const log: Array<string> = []

  const value = Signal("on")

  const App = component(() => {
    const current = read(value)

    if (current) {
      useEffect(
        () => {
          log.push(`start:${read(value)}`)

          return () => {
            log.push("stop")
          }
        },
        [],
        "effect",
      )
    }

    return div({}, [])
  })

  const root = mount(App())

  expect(log).toStrictEqual(["start:on"])

  value.write("")
  root.flush()

  expect(log).toStrictEqual(["start:on", "stop"])
})

it("is disposed on unmount", () => {
  const log: Array<string> = []

  const App = component(() => {
    useEffect(
      () => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      },
      [],
      "effect",
    )

    return div({}, [])
  })

  const root = mount(App())

  expect(log).toStrictEqual(["start"])

  root.unmount()
  expect(log).toStrictEqual(["start", "stop"])
})

it("re-renders after it writes to a signal the component reads", () => {
  const count = Signal(0)

  const App = component(() => {
    useEffect(
      () => {
        count.write(1)
      },
      [],
      "effect",
    )

    return div({}, [read(count)])
  })

  const root = mount(App())

  expect(text(root)).toBe("0")

  root.flush()
  expect(text(root)).toBe("1")
})

it("runs after every render when dependencies are undefined", () => {
  const log: Array<string> = []

  const tick = Signal(0)

  const App = component(() => {
    read(tick)
    useEffect(
      () => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      },
      // biome-ignore lint/correctness/useExhaustiveDependencies: undefined deliberately requests a run after every render
      undefined,
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["start"])

  tick.write(1)
  tick.write(2)
  root.flush()
  expect(log).toStrictEqual(["start", "stop", "start"])

  root.unmount()
  expect(log).toStrictEqual(["start", "stop", "start", "stop"])
})

it("does not subscribe to untracked signal reads inside the effect body", () => {
  const log: Array<number> = []

  const source = Signal(0)
  const tick = Signal(0)

  const App = component(() => {
    read(tick)
    useEffect(
      () => {
        log.push(untracked(source))
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual([0])

  source.write(1)
  root.flush()
  tick.write(1)
  root.flush()
  expect(log).toStrictEqual([0])

  root.unmount()
})

it("tracks signals with an empty dependency array and disconnects on unmount", () => {
  const log: Array<string> = []

  const source = Signal(0)
  const tick = Signal(0)

  const App = component(() => {
    read(tick)
    log.push("render")
    useEffect(
      () => {
        const value = read(source)

        log.push(`start:${value}`)

        return () => {
          log.push(`stop:${value}`)
        }
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["render", "start:0"])

  source.write(1)
  root.flush()
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1"])

  tick.write(1)
  root.flush()
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1", "render"])

  root.unmount()
  source.write(2)
  root.flush()
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1", "render", "stop:1"])
})

it("combines signal and dependency triggers into one re-run with the latest closure", () => {
  const log: Array<string> = []

  const label = Signal("a")
  const source = Signal(0)
  const tick = Signal(0)

  const App = component(() => {
    const current = read(label)

    useEffect(
      () => {
        const value = read(source)

        log.push(`start:${current}:${value}`)

        return () => {
          log.push(`stop:${current}:${value}`)
        }
      },
      [current],
      "effect",
    )

    return read(tick)
  })

  const root = mount(App())
  expect(log).toStrictEqual(["start:a:0"])

  // an unrelated render must not cancel a pending signal-driven re-run
  source.write(1)
  tick.write(1)
  root.flush()
  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1"])

  // a dependency change alone also re-runs the effect
  label.write("b")
  root.flush()
  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1", "stop:a:1", "start:b:1"])

  log.length = 0
  source.write(2)
  label.write("c")
  root.flush()
  expect(log).toStrictEqual(["stop:b:1", "start:c:2"])

  root.unmount()
})

it("replaces signal subscriptions when explicit dependencies select a different source", () => {
  const log: Array<number> = []

  const first = Signal(0)
  const second = Signal(10)
  const selection = Signal(true)

  const App = component(() => {
    const source = read(selection) ? first : second

    useEffect(
      () => {
        log.push(read(source))
      },
      [source],
      "effect",
    )

    return null
  })

  const root = mount(App())
  expect(log).toStrictEqual([0])

  selection.write(false)
  root.flush()
  expect(log).toStrictEqual([0, 10])

  first.write(1)
  root.flush()
  expect(log).toStrictEqual([0, 10])

  second.write(11)
  root.flush()
  expect(log).toStrictEqual([0, 10, 11])

  root.unmount()
})

it("refreshes signal subscriptions on signal-driven re-runs", () => {
  const log: Array<number> = []

  const first = Signal(0)
  const second = Signal(10)
  const selection = Signal(true)

  const App = component(() => {
    useEffect(
      () => {
        const source = read(selection) ? first : second

        log.push(read(source))
      },
      [],
      "effect",
    )

    return null
  })

  const root = mount(App())
  expect(log).toStrictEqual([0])

  selection.write(false)
  root.flush()
  expect(log).toStrictEqual([0, 10])

  first.write(1)
  root.flush()
  expect(log).toStrictEqual([0, 10])

  second.write(11)
  root.flush()
  expect(log).toStrictEqual([0, 10, 11])

  root.unmount()
})

it("compares dependencies with Object.is", () => {
  const log: Array<number> = []

  const value = Signal(Number.NaN)
  const tick = Signal(0)

  const App = component(() => {
    read(tick)

    const current = read(value)

    useEffect(
      () => {
        log.push(current)
      },
      [current],
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual([Number.NaN])

  tick.write(1)
  root.flush()
  expect(log).toStrictEqual([Number.NaN])

  value.write(0)
  root.flush()
  value.write(-0)
  root.flush()
  expect(log).toStrictEqual([Number.NaN, 0, -0])

  root.unmount()
})

it("re-runs when the dependency array grows without changing existing values", () => {
  const log: Array<string> = []

  const dependencies = Signal<ReadonlyArray<number>>([])

  const App = component(() => {
    const current = read(dependencies)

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
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["start:0"])

  dependencies.write([1])
  root.flush()
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

  dependencies.write([1, 2])
  root.flush()
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3"])

  dependencies.write([1, 2])
  root.flush()
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3"])

  root.unmount()
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3", "stop:3"])
})

it("re-runs when the dependency array shrinks without changing remaining values", () => {
  const log: Array<string> = []

  const dependencies = Signal<ReadonlyArray<number>>([1, 2])

  const App = component(() => {
    const current = read(dependencies)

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
      "effect",
    )

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["start:3"])

  dependencies.write([1])
  root.flush()
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1"])

  dependencies.write([])
  root.flush()
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0"])

  dependencies.write([])
  root.flush()
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0"])

  root.unmount()
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0", "stop:0"])
})

it("keeps effects with keyed loop items and cleans up removed items", () => {
  const log: Array<string> = []

  const items = Signal(["a", "b"])

  function useItem(item: string) {
    useEffect(
      () => {
        log.push(`start:${item}`)

        return () => {
          log.push(`stop:${item}`)
        }
      },
      [item],
      "effect",
    )
  }

  const App = component(() => {
    for (const item of read(items)) {
      key(item, () => {
        useItem(item)
      })
    }

    return null
  })

  const root = mount(App())
  expect(log).toStrictEqual(["start:a", "start:b"])

  items.write(["b", "a"])
  root.flush()
  expect(log).toStrictEqual(["start:a", "start:b"])

  items.write(["b"])
  root.flush()
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  root.unmount()
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})

it("cancels a queued re-run when a later render restores the last-run dependencies", () => {
  const log: Array<number> = []

  const value = Signal(0)

  const App = component(() => {
    const current = read(value)

    if (current === 1) {
      value.write(0)
    }

    useEffect(
      () => {
        log.push(current)
      },
      [current],
      "effect",
    )

    return null
  })

  const root = mount(App())
  expect(log).toStrictEqual([0])

  value.write(1)
  root.flush()
  expect(log).toStrictEqual([0])

  root.unmount()
})

it("disposes a queued effect when a later render drops its branch", () => {
  const log: Array<string> = []

  const value = Signal(0)

  const App = component(() => {
    const current = read(value)

    if (current === 1) {
      value.write(2)
    }

    if (current < 2) {
      useEffect(
        () => {
          log.push(`start:${current}`)

          return () => {
            log.push(`stop:${current}`)
          }
        },
        [current],
        "effect",
      )
    }

    return null
  })

  const root = mount(App())
  expect(log).toStrictEqual(["start:0"])

  value.write(1)
  root.flush()
  expect(log).toStrictEqual(["start:0", "stop:0"])

  root.unmount()
})

it("keeps lifetimes independent for refs and effects with the same id", () => {
  const log: Array<string> = []

  const value = Signal(0)
  const hasRef = Signal(true)
  const hasEffect = Signal(true)

  const App = component(() => {
    const current = read(value)
    const retained = read(hasRef)
      ? useRef(() => {
          log.push(`init:${current}`)

          return current
        }, "shared")
      : "empty"

    if (read(hasEffect)) {
      useEffect(
        () => {
          log.push(`start:${current}`)

          return () => {
            log.push(`stop:${current}`)
          }
        },
        [current],
        "shared",
      )
    }

    return div({}, [retained])
  })

  const root = mount(App())

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0"])

  value.write(1)
  root.flush()

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1"])

  hasEffect.write(false)
  root.flush()

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1"])

  hasEffect.write(true)
  root.flush()

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1", "start:1"])

  hasRef.write(false)
  root.flush()

  expect(text(root)).toBe("empty")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1", "start:1"])

  hasRef.write(true)
  root.flush()

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual([
    "init:0",
    "start:0",
    "stop:0",
    "start:1",
    "stop:1",
    "start:1",
    "init:1",
  ])

  root.unmount()

  expect(text(root)).toBe("")
  expect(log).toStrictEqual([
    "init:0",
    "start:0",
    "stop:0",
    "start:1",
    "stop:1",
    "start:1",
    "init:1",
    "stop:1",
  ])
})
