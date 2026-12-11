import { type Monitor, Signal, untracked } from "@owanturist/signal"
import {
  ErrorBoundary,
  act,
  keyed,
  lazy,
  memo,
  mount,
  use,
  useEffect,
  useEvent,
  useMemo,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { readReader } from "../fixtures/uncompiled"
import { render, text } from "../helpers"

describe("component-render", () => {
  it("supplies a reactive monitor and tracks every source read", ({ monitor }) => {
    const log: Array<number> = []

    const first = Signal(1)
    const second = Signal(2)
    const sum = {
      read: (monitor: Monitor) => first.read(monitor) + second.read(monitor),
    }

    const App = () => {
      const value = use((current) => {
        expect(current).not.toBe(monitor)

        return sum.read(current)
      })

      log.push(value)

      return <div>{value}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("3")
    expect(log).toStrictEqual([3])

    act(root, () => {
      first.write(3)
    })

    expect(text(root)).toBe("5")
    expect(log).toStrictEqual([3, 5])

    act(root, () => {
      second.write(4)
    })

    expect(text(root)).toBe("7")
    expect(log).toStrictEqual([3, 5, 7])

    root.unmount()
  })

  it("propagates reader failures without leaking render access", () => {
    const failure = new Error("reader failed")

    const Content = () =>
      use(() => {
        throw failure
      })

    expect(() => render(<Content />)).toThrow(failure)
    expect(() => use(() => 1)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
  })
  it.each([{ value: undefined }, { value: null }, { value: "metadata" }])(
    "reads and tracks a reader with noncallable then metadata: $value",
    ({ value: then }) => {
      const log: Array<number> = []

      const first = Signal(1)
      const second = Signal(2)
      const sum = Object.assign((monitor: Monitor) => first.read(monitor) + second.read(monitor), {
        then,
      })

      const Content = () => {
        const value = use(sum)
        expectTypeOf(value).toEqualTypeOf<number>()
        log.push(value)
        return <p>{value}</p>
      }

      const { act } = render(<Content />)

      expect(screen.getByText("3")).toBeInTheDocument()
      expect(log).toStrictEqual([3])

      act(() => {
        first.write(3)
        second.write(4)
      })

      expect(screen.getByText("7")).toBeInTheDocument()
      expect(log).toStrictEqual([3, 7])
    },
  )
})

describe("use-reader-callback (use(reader))", () => {
  it("shares the caller monitor across nested readers and subsequent reads", () => {
    const log: Array<number> = []

    const first = Signal(1)
    const second = Signal(2)
    const tail = Signal(0)

    const Content = () => {
      const current = use((monitor) => monitor)
      const sum = use((outer) =>
        use((inner) => {
          expect(outer).toBe(current)
          expect(inner).toBe(outer)
          return first.read(inner) + second.read(inner)
        }),
      )
      const value = sum + use(tail)
      log.push(value)
      return <p>{value}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual([3])

    act(() => {
      first.write(3)
    })

    expect(screen.getByText("5")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 5])

    act(() => {
      second.write(4)
    })

    expect(screen.getByText("7")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 5, 7])

    act(() => {
      tail.write(1)
    })

    expect(screen.getByText("8")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 5, 7, 8])
  })

  it("preserves render tracking after a caught nested failure", () => {
    const log: Array<unknown> = []

    const source = Signal(1)
    const failure = new Error("nested reader failed")

    const Content = () => {
      const current = use((monitor) => monitor)
      expect(() =>
        use(() =>
          use(() => {
            throw failure
          }),
        ),
      ).toThrow(failure)
      expect(use((monitor) => monitor)).toBe(current)
      const value = use((monitor) => source.read(monitor))
      log.push(value)
      return <p>{value}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual([1])
    expect(() => use(() => 1)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )

    act(() => {
      source.write(2)
    })

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual([1, 2])
  })

  it("preserves effect tracking after a caught nested failure", () => {
    const log: Array<unknown> = []

    const source = Signal(1)
    const failure = new Error("nested reader failed")

    const Content = () => {
      log.push("render")
      useEffect(() => {
        const current = use((monitor) => monitor)
        expect(() =>
          use(() =>
            use(() => {
              throw failure
            }),
          ),
        ).toThrow(failure)
        expect(use((monitor) => monitor)).toBe(current)
        log.push(use((monitor) => source.read(monitor)))
      }, [])
      return null
    }

    const { act } = render(<Content />)

    expect(log).toStrictEqual(["render", 1])
    expect(() => use(() => 1)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )

    act(() => {
      source.write(2)
    })

    expect(log).toStrictEqual(["render", 1, 2])
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("shares the untracked monitor across nested readers and restores render tracking", ({
    monitor,
  }) => {
    const log: Array<string> = []

    const first = Signal(1)
    const second = Signal(2)
    const tick = Signal(0)

    const Content = () => {
      const initial = useRef(() =>
        use((outer) => {
          expect(outer).toBe(monitor)
          return use((inner) => {
            expect(inner).toBe(outer)
            log.push("init")
            return first.read(inner) + second.read(inner)
          })
        }),
      )
      log.push(`render:${use(tick)}`)
      return <p>{initial}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "render:0"])

    act(() => {
      first.write(10)
      second.write(20)
    })

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "render:0"])

    act(() => tick.write(1))

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "render:0", "render:1"])
  })
})

describe("effect-callback", () => {
  it("tracks every source read without subscribing the component", ({ monitor }) => {
    const log: Array<string> = []

    const first = Signal(1)
    const second = Signal(2)

    const App = () => {
      log.push("render")
      useEffect(() => {
        expect(use((current) => current)).not.toBe(monitor)
        log.push(`effect:${use((monitor) => first.read(monitor) + second.read(monitor))}`)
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

  it("propagates reader failures without leaking the effect monitor", () => {
    const failure = new Error("reader failed")

    const Content = () => {
      useEffect(() => {
        use(() => {
          throw failure
        })
      }, [])

      return null
    }

    expect(() => mount(<Content />)).toThrow(failure)
    expect(() => use(() => 1)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
  })
})

describe("effect-cleanup", () => {
  it("reads current sources without subscribing on rerun or unmount", ({ monitor }) => {
    const log: Array<unknown> = []

    const source = Signal(10)
    const trigger = Signal(0)

    const Content = () => {
      log.push("render")
      useEffect(() => {
        use(trigger)
        return () => {
          log.push(
            use((current) => {
              expect(current).toBe(monitor)
              return source.read(current)
            }),
          )
        }
      }, [])

      return null
    }

    const { act, unmount } = render(<Content />)

    expect(log).toStrictEqual(["render"])

    act(() => {
      source.write(11)
    })

    expect(log).toStrictEqual(["render"])

    act(() => {
      trigger.write(1)
    })

    expect(log).toStrictEqual(["render", 11])

    act(() => {
      source.write(12)
    })

    expect(log).toStrictEqual(["render", 11])

    unmount()

    expect(log).toStrictEqual(["render", 11, 12])
  })
})

describe("dom-ref-callback", () => {
  it("keeps reads untracked on attach and detach", ({ monitor }) => {
    const log: Array<unknown> = []

    const source = Signal(1)

    const Content = () => {
      log.push("render")

      return (
        <p
          ref={() => {
            log.push(
              use((current) => current),
              use((monitor) => source.read(monitor)),
            )
          }}
        >
          ready
        </p>
      )
    }

    const { act, unmount } = render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", monitor, 1])

    act(() => {
      source.write(2)
    })

    expect(log).toStrictEqual(["render", monitor, 1])

    unmount()

    expect(screen.queryByText("ready")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render", monitor, 1, monitor, 2])
  })

  it("keeps nested reads untracked on attach and detach", ({ monitor }) => {
    const log: Array<unknown> = []

    const source = Signal(1)

    const Content = () => {
      log.push("render")

      return (
        <p
          ref={() => {
            log.push(
              use((current) => current),
              use(() => use(source)),
            )
          }}
        >
          ready
        </p>
      )
    }

    const { act, unmount } = render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", monitor, 1])

    act(() => {
      source.write(2)
    })

    expect(log).toStrictEqual(["render", monitor, 1])

    unmount()

    expect(screen.queryByText("ready")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render", monitor, 1, monitor, 2])
  })

  it("restores untracked reads after a caught nested reader failure", ({ monitor }) => {
    const log: Array<unknown> = []

    const source = Signal(1)
    const failure = new Error("reader failed")

    const Content = () => {
      log.push("render")
      return (
        <p
          ref={() => {
            expect(() =>
              use(() =>
                use(() => {
                  throw failure
                }),
              ),
            ).toThrow(failure)
            log.push(
              use((current) => {
                expect(current).toBe(monitor)
                return source.read(current)
              }),
            )
          }}
        >
          ready
        </p>
      )
    }

    const { act, unmount } = render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", 1])

    act(() => {
      source.write(2)
    })

    expect(log).toStrictEqual(["render", 1])

    unmount()

    expect(log).toStrictEqual(["render", 1, 2])
    expect(() => use((current) => current)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
  })
})

describe("event-handler", () => {
  it("supplies the untracked monitor to nested readers without subscribing the component", async ({
    monitor,
  }) => {
    const log: Array<string | number> = []

    const source = Signal(1)
    const user = userEvent.setup()

    const Content = () => {
      log.push("render")
      return (
        <button
          type="button"
          onClick={() => {
            log.push(
              use((outer) => {
                expect(outer).toBe(monitor)
                return use((inner) => {
                  expect(inner).toBe(outer)
                  return source.read(inner)
                })
              }),
            )
          }}
        >
          Read
        </button>
      )
    }

    const { act } = render(<Content />)

    expect(screen.getByRole("button", { name: "Read" })).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    await user.click(screen.getByRole("button", { name: "Read" }))

    expect(log).toStrictEqual(["render", 1])
    expect(() => use(() => 1)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )

    act(() => source.write(2))

    expect(log).toStrictEqual(["render", 1])

    await user.click(screen.getByRole("button", { name: "Read" }))

    expect(log).toStrictEqual(["render", 1, 2])
  })
})

describe("timer-callback", () => {
  it("rejects a plain timer read scheduled inside an event", () => {
    const checked = vi.fn()
    const reader = vi.fn(() => 1)
    vi.useFakeTimers()

    const App = () => {
      const schedule = useEvent(() => {
        setTimeout(() => {
          expect(() => use(reader)).toThrow(
            new Error(
              'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
            ),
          )
          checked()
        }, 0)
      })
      useEffect(() => {
        schedule()
      }, [])
      return null
    }

    render(<App />)
    vi.runAllTimers()

    expect(checked).toHaveBeenCalledOnce()
    expect(reader).not.toHaveBeenCalled()
  })

  it.each([
    { origin: "render", schedule: (work: VoidFunction) => work() },
    { origin: "initializer", schedule: (work: VoidFunction) => useRef(work) },
    { origin: "effect", schedule: (work: VoidFunction) => useEffect(work, [work]) },
    { origin: "cleanup", schedule: (work: VoidFunction) => useEffect(() => work, [work]) },
  ])("rejects before executing a reader scheduled by $origin", ({ schedule }) => {
    const log: Array<string> = []

    vi.useFakeTimers()

    const Content = () => {
      log.push("render")
      schedule(() => {
        setTimeout(() => {
          log.push("timer")
          expect(() =>
            use(() => {
              log.push("reader")
              return 1
            }),
          ).toThrow(
            new Error(
              'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
            ),
          )
        }, 0)
      })
      return <p>ready</p>
    }

    const { unmount } = render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    unmount()
    vi.runAllTimers()

    expect(log).toStrictEqual(["render", "timer"])
    vi.useRealTimers()
  })
})

describe("promise-continuation", () => {
  it("rejects a direct read after awaiting inside an event", async () => {
    const reader = vi.fn(() => 1)
    let continuation: Promise<unknown> = Promise.resolve()

    const App = () => {
      const read = useEvent(async () => {
        await Promise.resolve()
        return use(reader)
      })
      useEffect(() => {
        continuation = read()
      }, [])
      return null
    }

    render(<App />)

    await expect(continuation).rejects.toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
    expect(reader).not.toHaveBeenCalled()
  })

  it.each([
    { origin: "render", schedule: (work: VoidFunction) => work() },
    { origin: "initializer", schedule: (work: VoidFunction) => useRef(work) },
    { origin: "effect", schedule: (work: VoidFunction) => useEffect(work, [work]) },
    { origin: "cleanup", schedule: (work: VoidFunction) => useEffect(() => work, [work]) },
  ])("rejects before executing a reader scheduled by $origin", async ({ schedule }) => {
    const log: Array<string> = []

    let continuation = Promise.resolve()

    const Content = () => {
      log.push("render")
      schedule(() => {
        continuation = Promise.resolve().then(() => {
          log.push("continuation")
          expect(() =>
            use(() => {
              log.push("reader")
              return 1
            }),
          ).toThrow(
            new Error(
              'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
            ),
          )
        })
      })
      return <p>ready</p>
    }

    const { unmount } = render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    unmount()
    await continuation

    expect(log).toStrictEqual(["render", "continuation"])
  })
})

describe("standalone-call", () => {
  it("rejects before executing the reader", () => {
    const log: Array<string> = []

    expect(() =>
      use(() => {
        log.push("reader")
        return 1
      }),
    ).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
    expect(log).toStrictEqual([])
  })
})

describe("render-callback-prop", () => {
  it.each([
    { storage: "model", retain: (source: Signal<number>) => source },
    {
      storage: "parent ref with untracked",
      retain: (source: Signal<number>) => useRef(() => Signal(untracked(source))),
    },
    {
      storage: "parent ref with use",
      retain: (source: Signal<number>) => useRef(() => Signal(use(source))),
    },
  ])(
    "subscribes receiving children through shared and forwarded callbacks: $storage",
    ({ retain }) => {
      const log: Array<unknown> = []

      const initial = 1
      const changed = 2
      const model = Signal(initial)
      let retained = model

      const Content = ({ label, read }: { label: string; read: () => number }) => {
        log.push(label, read())
        return <p>{label}</p>
      }

      const Forward = ({ read }: { read: () => number }) => {
        log.push("forward")
        return <Content label="forwarded" read={read} />
      }

      const App = () => {
        log.push("parent")
        const source = retain(model)
        retained = source
        const read = () => use((current) => source.read(current))

        return (
          <>
            <Content label="direct" read={read} />
            <Forward read={read} />
          </>
        )
      }

      const { act } = render(<App />)

      expect(screen.getByText("direct")).toBeInTheDocument()
      expect(screen.getByText("forwarded")).toBeInTheDocument()
      expect(log).toStrictEqual(["parent", "direct", initial, "forward", "forwarded", initial])

      act(() => {
        retained.write(changed)
      })

      expect(log).toStrictEqual([
        "parent",
        "direct",
        initial,
        "forward",
        "forwarded",
        initial,
        "direct",
        changed,
        "forwarded",
        changed,
      ])
    },
  )
})

describe("error-fallback-callback", () => {
  it("tracks a source through the reader monitor", () => {
    const source = Signal("first")

    const Broken = () => {
      throw new Error("Failed.")
    }

    const { act } = render(
      <ErrorBoundary fallback={() => <p>{use((monitor) => source.read(monitor))}</p>}>
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByText("first")).toBeInTheDocument()

    act(() => source.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
  })
})

describe("without-compiler", () => {
  it("tracks reads without generated identities", () => {
    const log: Array<string> = []

    const source = Signal(0)

    const Content = () => {
      const value = readReader((current) => source.read(current))
      log.push(`render:${value}`)

      return <p>{value}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0"])

    act(() => {
      source.write(1)
    })

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0", "render:1"])
  })
})

describe("if-else", () => {
  it("executes and tracks only the selected reader", () => {
    const log: Array<string> = []

    const selected = Signal(true)
    const first = Signal(1)
    const second = Signal(2)

    const Content = () => {
      const value = use(selected)
        ? use((monitor) => {
            log.push("first")
            return first.read(monitor)
          })
        : use((monitor) => {
            log.push("second")
            return second.read(monitor)
          })

      return <p>{value}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    act(() => second.write(3))

    expect(log).toStrictEqual(["first"])

    act(() => selected.write(false))

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second"])

    act(() => first.write(4))

    expect(log).toStrictEqual(["first", "second"])

    act(() => second.write(5))

    expect(screen.getByText("5")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second", "second"])
  })
})

describe("early-return", () => {
  it("disconnects skipped reader dependencies and tracks them on reactivation", () => {
    const log: Array<string> = []

    const active = Signal(true)
    const source = Signal(1)

    const Content = () => {
      log.push("render")

      if (!use(active)) {
        return <p>inactive</p>
      }

      return <p>{use((monitor) => source.read(monitor))}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    act(() => active.write(false))

    expect(screen.getByText("inactive")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])

    act(() => source.write(2))

    expect(log).toStrictEqual(["render", "render"])

    act(() => active.write(true))

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render"])

    act(() => source.write(3))

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render", "render"])
  })
})

describe("unkeyed-loop", () => {
  it("shares the component monitor and refreshes dependencies as readers change", ({ monitor }) => {
    const log: Array<number> = []

    const first = Signal(1)
    const second = Signal(2)
    const sources = Signal([first, second])
    const monitors: Array<Monitor> = []

    const Content = () => {
      let sum = 0

      for (const source of use(sources)) {
        sum += use((current) => {
          monitors.push(current)
          return source.read(current)
        })
      }

      log.push(sum)

      return <p>{sum}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual([3])
    expect(monitors).toHaveLength(2)
    expect(monitors[0]).toBe(monitors[1])
    expect(monitors[0]).not.toBe(monitor)

    act(() => sources.write([second]))

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2])

    act(() => first.write(10))

    expect(log).toStrictEqual([3, 2])

    act(() => second.write(3))

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2, 3])

    act(() => sources.write([second, first]))

    expect(screen.getByText("13")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2, 3, 13])

    act(() => first.write(20))

    expect(screen.getByText("23")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2, 3, 13, 23])
  })
})

describe("keyed-loop", () => {
  it("keeps reader subscriptions on the executing component across reorder and removal", () => {
    const log: Array<string> = []

    const first = Signal(1)
    const second = Signal(2)
    const sources = Signal([
      { id: "first", source: first },
      { id: "second", source: second },
    ])

    const Content = () => {
      log.push("child")

      return (
        <p>
          {use(sources).map(({ id, source }) =>
            keyed(id, () => use((monitor) => source.read(monitor))),
          )}
        </p>
      )
    }

    const Parent = () => {
      log.push("parent")

      return <Content />
    }

    const { act } = render(<Parent />)

    expect(screen.getByText("12")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "child"])

    act(() =>
      sources.write([
        { id: "second", source: second },
        { id: "first", source: first },
      ]),
    )

    expect(screen.getByText("21")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "child", "child"])

    act(() => sources.write([{ id: "second", source: second }]))

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "child", "child", "child"])

    act(() => first.write(10))

    expect(log).toStrictEqual(["parent", "child", "child", "child"])

    act(() => second.write(3))

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "child", "child", "child", "child"])
  })
})

describe("readable-read", () => {
  it("rejects before executing the reader and restores subsequent render tracking", () => {
    const log: Array<string> = []

    const sourceValue = Signal(1)
    const tail = Signal(10)
    const source = {
      read(monitor: Monitor) {
        sourceValue.read(monitor)
        log.push("read")
        return use(() => {
          log.push("reader")
          return 1
        })
      },
    }

    const Content = () => {
      expect(() => use(source)).toThrow(
        new Error(
          'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
        ),
      )
      const value = use(tail)
      log.push(`render:${value}`)
      return <p>{value}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("10")).toBeInTheDocument()
    expect(log).toStrictEqual(["read", "render:10"])

    act(() => sourceValue.write(2))

    expect(screen.getByText("10")).toBeInTheDocument()
    expect(log).toStrictEqual(["read", "render:10", "read", "render:10"])

    act(() => tail.write(11))

    expect(screen.getByText("11")).toBeInTheDocument()
    expect(log).toStrictEqual(["read", "render:10", "read", "render:10", "read", "render:11"])
  })

  it("rejects before executing the reader and restores subsequent effect tracking", () => {
    const log: Array<string> = []

    const sourceValue = Signal(1)
    const tail = Signal(10)
    const source = {
      read(monitor: Monitor) {
        sourceValue.read(monitor)
        log.push("read")
        return use(() => {
          log.push("reader")
          return 1
        })
      },
    }

    const Content = () => {
      log.push("render")
      useEffect(() => {
        expect(() => use(source)).toThrow(
          new Error(
            'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
          ),
        )
        log.push(`effect:${use(tail)}`)
      }, [])
      return <p>ready</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "read", "effect:10"])

    act(() => sourceValue.write(2))

    expect(log).toStrictEqual(["render", "read", "effect:10", "read", "effect:10"])

    act(() => tail.write(11))

    expect(log).toStrictEqual([
      "render",
      "read",
      "effect:10",
      "read",
      "effect:10",
      "read",
      "effect:11",
    ])
  })

  it("rejects before executing a reader inside a signal child", () => {
    const log: Array<string> = []

    const source = {
      read() {
        log.push("read")
        return use(() => {
          log.push("reader")
          return "never"
        })
      },
    }

    expect(() => render(<p>{source}</p>)).toThrow(
      new Error(
        'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
      ),
    )
    expect(log).toStrictEqual(["read"])
  })

  it("rejects before executing a reader inside an ownerless property binding", () => {
    const log: Array<string> = []

    const source = {
      read() {
        log.push("read")
        return use(() => {
          log.push("reader")
          return "never"
        })
      },
    }

    expect(() =>
      render(
        <button type="button" title={source}>
          preview
        </button>,
      ),
    ).toThrow(new Error('Call "use" in the component body instead of a DOM property binding.'))
    expect(log).toStrictEqual(["read"])
  })
})

describe("lazy-loader", () => {
  it("rejects before executing the reader", () => {
    const log: Array<string> = []

    const Content = lazy(() => {
      log.push("loader")
      use(() => {
        log.push("reader")
        return 1
      })
      return Promise.resolve({ default: () => <p>ready</p> })
    })

    expect(() => render(<Content />)).toThrow(
      new Error('Call "use" in the component body instead of a "lazy" loader.'),
    )
    expect(log).toStrictEqual(["loader"])
  })
})

describe("use-memo-factory", () => {
  it("supplies the same tracked monitor to nested readers", ({ monitor }) => {
    const log: Array<string> = []

    const source = Signal("first")

    const App = () => {
      const value = useMemo(
        () =>
          use((outer) =>
            use((inner) => {
              expect(outer).not.toBe(monitor)
              expect(inner).toBe(outer)
              log.push("reader")
              return source.read(inner)
            }),
          ),
        [],
      )
      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["reader"])

    act(() => source.write("second"))
    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["reader", "reader"])
  })

  it("preserves the factory's registration restriction inside a reader", () => {
    const App = () => useMemo(() => use(() => useMemo(() => 1, [])), [])

    expect(() => render(<App />)).toThrow(
      new Error('Cannot call "useMemo" inside a "useMemo" factory.'),
    )
  })
})

describe("memo-comparator", () => {
  it("rejects before invoking the reader", () => {
    const reader = vi.fn(() => true)
    const Child = memo(
      () => null,
      () => use(reader),
    )

    const { rerender } = render(<Child />)

    expect(() => rerender(<Child />)).toThrow(
      new Error('Cannot call "use" inside a "memo" comparator.'),
    )
    expect(reader).not.toHaveBeenCalled()
  })
})

describe("use-event-callback", () => {
  it("reads current values without subscribing the component or the calling effect", () => {
    const log: Array<string> = []

    const source = Signal(1)
    const effectSource = Signal(10)

    const App = () => {
      log.push("render")
      const read = useEvent(() => use((monitor) => source.read(monitor)))
      useEffect(() => {
        log.push(`${read()}/${use(effectSource)}`)
      }, [])
      return null
    }

    const { act } = render(<App />)
    expect(log).toStrictEqual(["render", "1/10"])

    act(() => source.write(2))
    expect(log).toStrictEqual(["render", "1/10"])

    act(() => effectSource.write(11))
    expect(log).toStrictEqual(["render", "1/10", "2/11"])
  })
})
