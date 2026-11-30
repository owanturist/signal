import { type Monitor, Signal, untracked } from "@owanturist/signal"
import { act, keyed, mount, read, useEffect, useRef } from "@owanturist/signal-dom"

import { text } from "./helpers"

it("calls its listener without arguments on initial and signal-driven runs", () => {
  const log: Array<Array<unknown>> = []

  const source = Signal(0)

  const App = () => {
    useEffect((...args: Array<unknown>) => {
      log.push(args)
      read(source)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([[]])

  act(root, () => {
    source.write(1)
  })

  expect(log).toStrictEqual([[], []])

  root.unmount()
})

it("tracks custom readers and multiple signals through its own monitor", ({ monitor }) => {
  const log: Array<string> = []

  const first = Signal(1)
  const second = Signal(2)
  const sum = (monitor: Monitor) => first.read(monitor) + second.read(monitor)

  const App = () => {
    log.push("render")
    useEffect(() => {
      expect(read((current) => current)).not.toBe(monitor)
      log.push(`effect:${read(sum)}`)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "effect:3"])

  act(root, () => {
    first.write(3)
  })

  expect(log).toStrictEqual(["render", "effect:3", "effect:5"])

  act(root, () => {
    second.write(4)
  })

  expect(log).toStrictEqual(["render", "effect:3", "effect:5", "effect:7"])

  root.unmount()
})

it("keeps cleanup reads untracked", ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(0)
  const cleanupSource = Signal(10)

  const App = () => {
    log.push("render")
    useEffect(() => {
      log.push(`start:${read(source)}`)

      return () => {
        expect(read((current) => current)).toBe(monitor)
        log.push(`stop:${read(cleanupSource)}`)
      }
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "start:0"])

  act(root, () => {
    source.write(1)
  })

  expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

  act(root, () => {
    cleanupSource.write(11)
  })

  expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

  root.unmount()

  expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1", "stop:11"])
})

it("restores its monitor after mounting another root", () => {
  const log: Array<string> = []

  const inner = Signal(0)
  const outer = Signal(10)

  const Inner = () => {
    log.push(`inner:${read(inner)}`)

    return null
  }

  const App = () => {
    log.push("render")
    useEffect(() => {
      const nested = mount(<Inner />)

      log.push(`outer:${read(outer)}`)

      return () => nested.unmount()
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "inner:0", "outer:10"])

  act(root, () => {
    outer.write(11)
  })

  expect(log).toStrictEqual(["render", "inner:0", "outer:10", "inner:0", "outer:11"])

  root.unmount()
})

it("restores the untracked monitor when an effect throws", ({ monitor }) => {
  const log: Array<number> = []

  const source = Signal(0)

  const App = () => {
    useEffect(() => {
      const value = read(source)

      if (value > 0) {
        throw new Error("effect failed")
      }

      log.push(value)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([0])
  expect(read((current) => current)).toBe(monitor)

  expect(() =>
    act(root, () => {
      source.write(1)
    }),
  ).toThrow("effect failed")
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

  const App = () => {
    log.push("render")
    useEffect(() => {
      log.push(`effect:${read(source)}`)
      readLater()
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "effect:0"])

  await Promise.resolve()

  expect(log).toStrictEqual(["render", "effect:0", "later:10"])

  act(root, () => {
    later.write(11)
  })

  expect(log).toStrictEqual(["render", "effect:0", "later:10"])

  act(root, () => {
    source.write(1)
  })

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

  const App = () => {
    log.push("render")
    useEffect(() => {
      log.push(`effect:${read(source)}`)

      const timer = setTimeout(() => {
        expect(read((current) => current)).toBe(monitor)
        log.push(`timer:${read(later)}`)
      }, 0)

      return () => clearTimeout(timer)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "effect:0"])

  act(root, () => {
    later.write(11)
  })
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11"])

  act(root, () => {
    later.write(12)
  })
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11"])

  act(root, () => {
    source.write(1)
  })

  expect(log).toStrictEqual(["render", "effect:0", "timer:11", "effect:1"])

  vi.runAllTimers()

  expect(log).toStrictEqual(["render", "effect:0", "timer:11", "effect:1", "timer:12"])

  root.unmount()
  vi.useRealTimers()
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

it("lives while its branch renders", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const tick = Signal(0)

  const App = () => {
    read(tick)

    if (read(active)) {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])
    }

    return <div />
  }

  const root = mount(<App />)
  expect(log).toStrictEqual([])

  act(root, () => {
    active.write(true)
  })
  expect(log).toStrictEqual(["start"])

  // a re-render that still takes the branch keeps the effect running
  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual(["start"])

  act(root, () => {
    active.write(false)
  })
  expect(log).toStrictEqual(["start", "stop"])

  act(root, () => {
    active.write(true)
  })
  expect(log).toStrictEqual(["start", "stop", "start"])
})

it("cleans up when an early return skips it and starts fresh when called again", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const source = Signal(0)

  const App = () => {
    if (!read(active)) {
      return <div>closed</div>
    }

    useEffect(() => {
      const value = read(source)

      log.push(`start:${value}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [])

    return <div>open</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual([])

  act(root, () => {
    active.write(true)
  })
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0"])

  // no committed render skips the effect during a batched close/reopen
  act(root, () => {
    active.write(false)
    active.write(true)
  })
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0"])

  act(root, () => {
    active.write(false)
  })
  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual(["start:0", "stop:0"])

  // cleanup also disconnects the effect's signal subscriptions
  act(root, () => {
    source.write(1)
  })
  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual(["start:0", "stop:0"])

  act(root, () => {
    active.write(true)
  })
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

  const App = () => {
    read(tick)

    const current = read(label)
    const value = read(source)

    useEffect(() => {
      log.push(`${current}:${value}`)
    }, [current, value])

    return <div>{current}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("a")
  expect(log).toStrictEqual(["a:0"])

  // an unrelated render leaves the dependencies unchanged
  act(root, () => {
    tick.write(1)
  })
  expect(text(root)).toBe("a")
  expect(log).toStrictEqual(["a:0"])

  // the changed dependency runs the latest render's closure
  act(root, () => {
    label.write("b")
    source.write(1)
  })
  expect(log).toStrictEqual(["a:0", "b:1"])
})

it("re-runs after rendering and cleans up the previous dependency value first", () => {
  const log: Array<string> = []

  const count = Signal(0)

  const App = () => {
    const value = read(count)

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

  act(root, () => {
    count.write(1)
  })

  expect(log).toStrictEqual(["render:0", "effect:0", "render:1", "cleanup:0", "effect:1"])
})

it("does not re-run when the same write makes the render drop it", () => {
  const log: Array<string> = []

  const value = Signal("on")

  const App = () => {
    const current = read(value)

    if (current) {
      useEffect(() => {
        log.push(`start:${read(value)}`)

        return () => {
          log.push("stop")
        }
      }, [])
    }

    return <div />
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:on"])

  act(root, () => {
    value.write("")
  })

  expect(log).toStrictEqual(["start:on", "stop"])
})

it("re-renders after it writes to a signal the component reads", () => {
  const count = Signal(0)

  const App = () => {
    useEffect(() => {
      count.write(1)
    }, [])

    return <div>{read(count)}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")

  act(root, () => undefined)
  expect(text(root)).toBe("1")
})

it("runs after every render when dependencies are undefined", () => {
  const log: Array<string> = []

  const tick = Signal(0)

  const App = () => {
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
    )

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start"])

  act(root, () => {
    tick.write(1)
    tick.write(2)
  })
  expect(log).toStrictEqual(["start", "stop", "start"])

  root.unmount()
  expect(log).toStrictEqual(["start", "stop", "start", "stop"])
})

it("does not subscribe to untracked signal reads inside the effect body", () => {
  const log: Array<number> = []

  const source = Signal(0)
  const tick = Signal(0)

  const App = () => {
    read(tick)
    useEffect(() => {
      log.push(untracked(source))
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([0])

  act(root, () => {
    source.write(1)
  })
  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual([0])

  root.unmount()
})

it("tracks signals with an empty dependency array and disconnects on unmount", () => {
  const log: Array<string> = []

  const source = Signal(0)
  const tick = Signal(0)

  const App = () => {
    read(tick)
    log.push("render")
    useEffect(() => {
      const value = read(source)

      log.push(`start:${value}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render", "start:0"])

  act(root, () => {
    source.write(1)
  })
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1"])

  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1", "render"])

  act(root, () => {
    root.unmount()
    source.write(2)
  })
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1", "render", "stop:1"])
})

it("combines signal and dependency triggers into one re-run with the latest closure", () => {
  const log: Array<string> = []

  const label = Signal("a")
  const source = Signal(0)
  const tick = Signal(0)

  const App = () => {
    const current = read(label)

    useEffect(() => {
      const value = read(source)

      log.push(`start:${current}:${value}`)

      return () => {
        log.push(`stop:${current}:${value}`)
      }
    }, [current])

    return read(tick)
  }

  const root = mount(<App />)
  expect(log).toStrictEqual(["start:a:0"])

  // an unrelated render must not cancel a pending signal-driven re-run
  act(root, () => {
    source.write(1)
    tick.write(1)
  })
  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1"])

  // a dependency change alone also re-runs the effect
  act(root, () => {
    label.write("b")
  })
  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1", "stop:a:1", "start:b:1"])

  log.length = 0
  act(root, () => {
    source.write(2)
    label.write("c")
  })
  expect(log).toStrictEqual(["stop:b:1", "start:c:2"])

  root.unmount()
})

it("replaces signal subscriptions when explicit dependencies select a different source", () => {
  const log: Array<number> = []

  const first = Signal(0)
  const second = Signal(10)
  const selection = Signal(true)

  const App = () => {
    const source = read(selection) ? first : second

    useEffect(() => {
      log.push(read(source))
    }, [source])

    return null
  }

  const root = mount(<App />)
  expect(log).toStrictEqual([0])

  act(root, () => {
    selection.write(false)
  })
  expect(log).toStrictEqual([0, 10])

  act(root, () => {
    first.write(1)
  })
  expect(log).toStrictEqual([0, 10])

  act(root, () => {
    second.write(11)
  })
  expect(log).toStrictEqual([0, 10, 11])

  root.unmount()
})

it("refreshes signal subscriptions on signal-driven re-runs", () => {
  const log: Array<number> = []

  const first = Signal(0)
  const second = Signal(10)
  const selection = Signal(true)

  const App = () => {
    useEffect(() => {
      const source = read(selection) ? first : second

      log.push(read(source))
    }, [])

    return null
  }

  const root = mount(<App />)
  expect(log).toStrictEqual([0])

  act(root, () => {
    selection.write(false)
  })
  expect(log).toStrictEqual([0, 10])

  act(root, () => {
    first.write(1)
  })
  expect(log).toStrictEqual([0, 10])

  act(root, () => {
    second.write(11)
  })
  expect(log).toStrictEqual([0, 10, 11])

  root.unmount()
})

it("compares dependencies with Object.is", () => {
  const log: Array<number> = []

  const value = Signal(Number.NaN)
  const tick = Signal(0)

  const App = () => {
    read(tick)

    const current = read(value)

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

it("re-runs when the dependency array grows without changing existing values", () => {
  const log: Array<string> = []

  const dependencies = Signal<ReadonlyArray<number>>([])

  const App = () => {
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
    )

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:0"])

  act(root, () => {
    dependencies.write([1])
  })
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

  act(root, () => {
    dependencies.write([1, 2])
  })
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3"])

  act(root, () => {
    dependencies.write([1, 2])
  })
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3"])

  root.unmount()
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3", "stop:3"])
})

it("re-runs when the dependency array shrinks without changing remaining values", () => {
  const log: Array<string> = []

  const dependencies = Signal<ReadonlyArray<number>>([1, 2])

  const App = () => {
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
    )

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:3"])

  act(root, () => {
    dependencies.write([1])
  })
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1"])

  act(root, () => {
    dependencies.write([])
  })
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0"])

  act(root, () => {
    dependencies.write([])
  })
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0"])

  root.unmount()
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0", "stop:0"])
})

it("keeps effects with keyed loop items and cleans up removed items", () => {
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
    for (const item of read(items)) {
      keyed(item, () => {
        useItem(item)
      })
    }

    return null
  }

  const root = mount(<App />)
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(root, () => {
    items.write(["b", "a"])
  })
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(root, () => {
    items.write(["b"])
  })
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  root.unmount()
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})

it("cancels a queued re-run when a later render restores the last-run dependencies", () => {
  const log: Array<number> = []

  const value = Signal(0)

  const App = () => {
    const current = read(value)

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

it("disposes a queued effect when a later render drops its branch", () => {
  const log: Array<string> = []

  const value = Signal(0)

  const App = () => {
    const current = read(value)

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

  act(root, () => {
    value.write(1)
  })
  expect(log).toStrictEqual(["start:0", "stop:0"])

  root.unmount()
})

it("does not start a newly created effect if a pending render drops it", () => {
  const log: Array<string> = []

  const value = Signal(0)

  const App = () => {
    const current = read(value)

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

  act(root, () => {
    value.write(1)
  })

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([])

  root.unmount()
})

it("keeps lifetimes independent for refs and effects", () => {
  const log: Array<string> = []

  const value = Signal(0)
  const hasRef = Signal(true)
  const hasEffect = Signal(true)

  const App = () => {
    const current = read(value)
    const retained = read(hasRef)
      ? useRef(() => {
          log.push(`init:${current}`)

          return current
        })
      : "empty"

    if (read(hasEffect)) {
      useEffect(() => {
        log.push(`start:${current}`)

        return () => {
          log.push(`stop:${current}`)
        }
      }, [current])
    }

    return <div>{retained}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0"])

  act(root, () => {
    value.write(1)
  })

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1"])

  act(root, () => {
    hasEffect.write(false)
  })

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1"])

  act(root, () => {
    hasEffect.write(true)
  })

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1", "start:1"])

  act(root, () => {
    hasRef.write(false)
  })

  expect(text(root)).toBe("empty")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1", "start:1"])

  act(root, () => {
    hasRef.write(true)
  })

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

it("runs after every render when the dependency array is omitted", () => {
  const log: Array<number> = []

  const tick = Signal(0)

  const App = () => {
    const value = read(tick)

    useEffect(() => {
      log.push(value)
    })

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([0])

  act(root, () => {
    tick.write(1)
  })

  expect(log).toStrictEqual([0, 1])

  root.unmount()
})
