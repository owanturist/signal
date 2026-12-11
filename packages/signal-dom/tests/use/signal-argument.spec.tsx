import { type ReadableSignal, Signal, untracked } from "@owanturist/signal"
import {
  ErrorBoundary,
  act,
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

import { transformHooks } from "../../compiler/transform"
import { readSignal } from "../fixtures/uncompiled"
import { deferred, render, text } from "../helpers"

describe("component-render", () => {
  it("rejects reads after a failed render without retaining its owner", () => {
    const source = Signal(1)

    const App = () => {
      use(source)
      throw new Error("render failed")
    }

    expect(() => mount(<App />)).toThrow(new Error("render failed"))
    expect(() => use(source)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
  })

  it("subscribes the component and renders updated values", () => {
    const count = Signal(0)
    const onRender = vi.fn()

    const App = () => {
      onRender()

      return <div>{use(count)}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("0")
    expect(onRender).toHaveBeenCalledOnce()

    act(root, () => {
      count.write(1)
    })

    expect(text(root)).toBe("1")
    expect(onRender).toHaveBeenCalledTimes(2)
  })

  it.each([{ value: undefined }, { value: null }, { value: "metadata" }])(
    "reads signals with noncallable then metadata: $value",
    ({ value: then }) => {
      const log: Array<string> = []

      const source = {
        then,
        read() {
          log.push("read")
          return 42
        },
      }

      const Content = () => {
        const value = use(source)
        expectTypeOf(value).toEqualTypeOf<number>()
        return <p>{value}</p>
      }

      render(<Content />)

      expect(screen.getByText("42")).toBeInTheDocument()
      expect(log).toStrictEqual(["read"])
    },
  )
})

describe("use-reader-callback (use(reader))", () => {
  it("tracks the executing child, replaces sources, and preserves later reads", () => {
    const log: Array<string> = []

    const first = Signal(1)
    const second = Signal(10)
    const selected = Signal({ source: first })
    const tail = Signal(0)

    const Content = () => {
      const value = use(() => use(use(selected).source))
      const suffix = use(tail)
      log.push(`${value}:${suffix}`)
      return (
        <p>
          {value}:{suffix}
        </p>
      )
    }

    const App = () => {
      log.push("parent")
      return <Content />
    }

    const { act } = render(<App />)

    expect(screen.getByText("1:0")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "1:0"])

    act(() => {
      first.write(2)
    })

    expect(screen.getByText("2:0")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "1:0", "2:0"])

    act(() => {
      selected.write({ source: second })
    })

    expect(screen.getByText("10:0")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0"])

    act(() => {
      first.write(3)
    })

    expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0"])

    act(() => {
      second.write(11)
    })

    expect(screen.getByText("11:0")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0", "11:0"])

    act(() => {
      tail.write(1)
    })

    expect(screen.getByText("11:1")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0", "11:0", "11:1"])
  })

  it("tracks only the effect and replaces nested subscriptions", () => {
    const log: Array<string> = []

    const first = Signal(1)
    const second = Signal(10)
    const selected = Signal({ source: first })
    const tail = Signal(0)

    const Content = () => {
      log.push("render")
      useEffect(() => {
        const value = use(() => use(use(selected).source))
        log.push(`${value}:${use(tail)}`)
      }, [])
      return null
    }

    const { act } = render(<Content />)

    expect(log).toStrictEqual(["render", "1:0"])

    act(() => {
      first.write(2)
    })

    expect(log).toStrictEqual(["render", "1:0", "2:0"])

    act(() => {
      selected.write({ source: second })
    })

    expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0"])

    act(() => {
      first.write(3)
    })

    expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0"])

    act(() => {
      second.write(11)
    })

    expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0", "11:0"])

    act(() => {
      tail.write(1)
    })

    expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0", "11:0", "11:1"])
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("reads untracked and restores the surrounding render tracking", () => {
    const log: Array<string> = []

    const source = Signal(1)
    const tick = Signal(0)

    const Content = () => {
      const initial = useRef(() => {
        const value = use(source)
        log.push(`init:${value}`)
        return value
      })
      log.push(`render:${use(tick)}`)
      return <p>{initial}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["init:1", "render:0"])

    act(() => source.write(2))

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["init:1", "render:0"])

    act(() => tick.write(1))

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["init:1", "render:0", "render:1"])
  })

  it("subscribes the child calling a returned reader and rejects standalone calls", () => {
    const log: Array<string | number> = []

    const source = Signal(1)
    let read: () => number

    const Content = ({ read }: { read: () => number }) => {
      const value = read()
      log.push(value)
      return <p>{value}</p>
    }

    const App = () => {
      log.push("parent")
      read = useRef(() => () => use(source))
      return <Content read={read} />
    }

    const { act } = render(<App />)

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1])
    expect(() => read()).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )

    act(() => source.write(2))

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1, 2])
    expect(() => read()).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
  })

  it("tracks returned readers in their executing effect instead of the creating render", () => {
    const log: Array<string | number> = []

    const source = Signal(1)

    const Content = () => {
      log.push("render")
      const read = useRef(() => () => use(source))
      useEffect(() => {
        log.push(read())
      }, [])
      return null
    }

    const { act } = render(<Content />)

    expect(log).toStrictEqual(["render", 1])

    act(() => source.write(2))

    expect(log).toStrictEqual(["render", 1, 2])
  })
})

describe("effect-cleanup", () => {
  it("reads current values untracked during rerun and unmount cleanup", () => {
    const log: Array<string> = []

    const source = Signal(1)
    const trigger = Signal(0)

    const Content = () => {
      useEffect(() => {
        log.push(`effect:${use(trigger)}`)
        return () => {
          log.push(`cleanup:${use(source)}`)
        }
      }, [])
      return null
    }

    const { act, unmount } = render(<Content />)

    expect(log).toStrictEqual(["effect:0"])

    act(() => {
      source.write(2)
    })

    expect(log).toStrictEqual(["effect:0"])

    act(() => trigger.write(1))

    expect(log).toStrictEqual(["effect:0", "cleanup:2", "effect:1"])

    unmount()

    expect(log).toStrictEqual(["effect:0", "cleanup:2", "effect:1", "cleanup:2"])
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
              use(source),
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

  it("keeps reads untracked when mounted by an active effect", ({ monitor }) => {
    const log: Array<unknown> = []

    const source = Signal(0)

    const Content = () => {
      useEffect(() => {
        const root = mount(
          <p
            ref={() => {
              log.push(
                use((current) => current),
                use(source),
              )
            }}
          />,
          document.createElement("main"),
        )
        return root.unmount
      }, [])
      return null
    }

    const { act, unmount } = render(<Content />)

    expect(log).toStrictEqual([monitor, 0])

    act(() => source.write(1))

    expect(log).toStrictEqual([monitor, 0])

    unmount()

    expect(log).toStrictEqual([monitor, 0, monitor, 1])
  })
})

describe("event-handler", () => {
  it("reads untracked in a synchronously dispatched handler and restores the interrupted render monitor and hook owner", () => {
    const log: Array<string | number> = []

    const source = Signal(1)
    const eventSource = Signal(10)
    const button = Signal<HTMLButtonElement | null>(null)
    const references: Array<object> = []

    render(
      <button
        type="button"
        ref={button}
        onClick={() => {
          log.push(`event:${use(eventSource)}`)
        }}
      >
        Read
      </button>,
    )

    expect(screen.getByRole("button", { name: "Read" })).toBeInTheDocument()
    expect(log).toStrictEqual([])

    const Content = () => {
      untracked(button)!.click()
      references.push(useRef({}))
      const value = use(source)
      log.push(value)
      return <p>{value}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["event:10", 1])
    expect(references).toHaveLength(1)

    act(() => eventSource.write(11))

    expect(log).toStrictEqual(["event:10", 1])
    expect(references).toHaveLength(1)

    act(() => source.write(2))

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual(["event:10", 1, "event:11", 2])
    expect(references).toHaveLength(2)
    expect(references[1]).toBe(references[0])
  })
})

describe("timer-callback", () => {
  it("rejects a plain timer read scheduled inside an event", () => {
    const checked = vi.fn()
    const source = Signal(1)
    vi.useFakeTimers()

    const App = () => {
      const schedule = useEvent(() => {
        setTimeout(() => {
          expect(() => use(source)).toThrow(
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
  })

  it("does not retain a JSX handler's monitor in a timer", async () => {
    const log: Array<number | string> = []

    const source = Signal(1)
    vi.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

    const Content = () => (
      <button
        type="button"
        onClick={() => {
          log.push(use(source))
          setTimeout(() => {
            expect(() => use(source)).toThrow(
              new Error(
                'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
              ),
            )
            log.push("timer")
          }, 100)
        }}
      >
        Read
      </button>
    )

    render(<Content />)

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "Read" }))

    expect(log).toStrictEqual([1])

    vi.runAllTimers()

    expect(log).toStrictEqual([1, "timer"])
    vi.useRealTimers()
  })

  it.each([
    { origin: "render", schedule: (callback: VoidFunction) => callback() },
    { origin: "initializer", schedule: (callback: VoidFunction) => useRef(callback) },
    { origin: "effect", schedule: (callback: VoidFunction) => useEffect(callback, [callback]) },
    {
      origin: "cleanup",
      schedule: (callback: VoidFunction) => useEffect(() => callback, [callback]),
    },
  ])("rejects reads in a timer created during $origin", ({ schedule }) => {
    const log: Array<string> = []

    const source = Signal(1)
    vi.useFakeTimers()

    const Content = () => {
      schedule(() => {
        setTimeout(() => {
          expect(() => use(source)).toThrow(
            new Error(
              'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
            ),
          )
          log.push("timer")
        }, 0)
      })
      return null
    }

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual([])

    unmount()
    vi.runAllTimers()

    expect(log).toStrictEqual(["timer"])
    vi.useRealTimers()
  })
})

describe("promise-continuation", () => {
  it("rejects a direct read after awaiting inside an event", async () => {
    const source = Signal(1)
    let continuation: Promise<unknown> = Promise.resolve()

    const App = () => {
      const read = useEvent(async () => {
        await Promise.resolve()
        return use(source)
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
  })

  it("does not retain a JSX handler's monitor after await", async () => {
    const log: Array<number | string> = []

    const source = Signal(1)
    const completion = deferred<void>()
    const user = userEvent.setup()

    const Content = () => (
      <button
        type="button"
        onClick={async () => {
          log.push(use(source))
          await completion.promise
          expect(() => use(source)).toThrow(
            new Error(
              'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
            ),
          )
          log.push("continuation")
        }}
      >
        Read
      </button>
    )

    const { act } = render(<Content />)

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "Read" }))

    expect(log).toStrictEqual([1])

    await act(async () => {
      completion.resolve()
      await completion.promise
    })

    expect(log).toStrictEqual([1, "continuation"])
  })

  it.each([
    { origin: "render", schedule: (callback: VoidFunction) => callback() },
    { origin: "initializer", schedule: (callback: VoidFunction) => useRef(callback) },
    { origin: "effect", schedule: (callback: VoidFunction) => useEffect(callback, [callback]) },
    {
      origin: "cleanup",
      schedule: (callback: VoidFunction) => useEffect(() => callback, [callback]),
    },
  ])("rejects reads in a promise continuation created during $origin", async ({ schedule }) => {
    const log: Array<string> = []

    const source = Signal(1)
    const completion = deferred<void>()
    let continuation = Promise.resolve()

    const Content = () => {
      schedule(() => {
        continuation = completion.promise.then(() => {
          expect(() => use(source)).toThrow(
            new Error(
              'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
            ),
          )
          log.push("continuation")
        })
      })
      return null
    }

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual([])

    unmount()
    completion.resolve()
    await continuation

    expect(log).toStrictEqual(["continuation"])
  })
})

describe("standalone-call", () => {
  it("rejects before inspecting or reading the source", () => {
    const log: Array<string> = []

    const source = {
      // biome-ignore lint/suspicious/noThenProperty: rejection must precede promise detection.
      get then() {
        log.push("then")
        return undefined
      },
      read() {
        log.push("read")
        return 1
      },
    }

    expect(() => use(source)).toThrow(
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
        const read = () => use(source)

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

describe("readable-read", () => {
  it("rejects ambient reads and restores the render monitor and hook owner", () => {
    const log: Array<string> = []

    const value = Signal("first")
    const references: Array<object> = []
    const source: ReadableSignal<string> = {
      read() {
        log.push("read")
        return use(value)
      },
    }

    const App = () => {
      log.push("render")
      expect(() => use(source)).toThrow(
        new Error(
          'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
        ),
      )
      references.push(useRef({}))
      return <p>{use(value)}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "read"])
    expect(references).toHaveLength(1)

    act(() => value.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "read", "render", "read"])
    expect(references).toHaveLength(2)
    expect(references[1]).toBe(references[0])
  })

  it("rejects ambient reads in an effect and restores its tracking", () => {
    const log: Array<string | number> = []

    const value = Signal(1)
    const tick = Signal(0)
    const source = {
      read() {
        log.push("read")
        return use(value)
      },
    }

    const App = () => {
      log.push("render")
      useEffect(() => {
        expect(() => use(source)).toThrow(
          new Error(
            'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
          ),
        )
        log.push(use(tick))
      }, [])
      return null
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["render", "read", 0])

    act(() => value.write(2))

    expect(log).toStrictEqual(["render", "read", 0])

    act(() => tick.write(1))

    expect(log).toStrictEqual(["render", "read", 0, "read", 1])
  })

  it("rejects ambient reads in signal children", () => {
    const log: Array<string> = []

    const value = Signal("first")
    const source: ReadableSignal<string> = {
      read() {
        log.push("read")
        return use(value)
      },
    }

    const App = () => {
      log.push("render")
      return <p>{source}</p>
    }

    expect(() => render(<App />)).toThrow(
      new Error(
        'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
      ),
    )
    expect(log).toStrictEqual(["render", "read"])
  })

  it("rejects ambient reads in an ownerless property binding", () => {
    const source = Signal("title")
    const title = { read: () => use(source) }

    expect(() =>
      render(
        <button type="button" title={title}>
          preview
        </button>,
      ),
    ).toThrow(new Error('Call "use" in the component body instead of a DOM property binding.'))
  })
})

describe("error-fallback-callback", () => {
  it("tracks the fallback without retrying failed content", () => {
    const log: Array<string> = []

    const source = Signal("first")

    const Broken = () => {
      log.push("content")
      throw new Error("Failed.")
    }

    const { act } = render(
      <ErrorBoundary fallback={() => <p>{use(source)}</p>}>
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])

    act(() => source.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])
  })
})

describe("without-compiler", () => {
  it("tracks reads without generated identities", () => {
    const log: Array<string> = []

    const source = Signal(0)

    const Content = () => {
      const value = readSignal(source)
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

  it.each([
    { mode: "development", production: false },
    { mode: "production", production: true },
  ])("leaves ordinary use calls untouched in $mode", ({ production }) => {
    const source = `import { use } from "@owanturist/signal-dom"
export const readSignal = (source) => use(source)`

    expect(transformHooks(source, { filename: "/app/readers.ts", production })).toBeNull()
  })
})

describe("if-else", () => {
  it("tracks only the signals of the branch it rendered", () => {
    const isFirst = Signal(true)
    const first = Signal("first")
    const second = Signal("second")
    const onRender = vi.fn()

    const App = () => {
      onRender()

      return <div>{use(isFirst) ? use(first) : use(second)}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("first")
    expect(onRender).toHaveBeenCalledOnce()

    act(root, () => {
      second.write("SECOND")
    })
    expect(onRender).toHaveBeenCalledOnce()

    act(root, () => {
      isFirst.write(false)
    })
    expect(text(root)).toBe("SECOND")
    expect(onRender).toHaveBeenCalledTimes(2)

    // the first branch is no longer rendered, so its signal no longer matters
    act(root, () => {
      first.write("FIRST")
    })
    expect(onRender).toHaveBeenCalledTimes(2)

    act(root, () => {
      second.write("again")
    })
    expect(text(root)).toBe("again")
    expect(onRender).toHaveBeenCalledTimes(3)
  })
})

describe("early-return", () => {
  it("disconnects skipped reads and subscribes again on reactivation", () => {
    const log: Array<string> = []

    const active = Signal(true)
    const source = Signal(1)

    const Content = () => {
      log.push("render")

      if (!use(active)) {
        return <p>inactive</p>
      }

      return <p>{use(source)}</p>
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
  it("replaces subscriptions when loop membership changes", () => {
    const log: Array<number> = []

    const first = Signal(1)
    const second = Signal(2)
    const sources = Signal([first, second])

    const Content = () => {
      let sum = 0

      for (const source of use(sources)) {
        sum += use(source)
      }

      log.push(sum)

      return <p>{sum}</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual([3])

    act(() => sources.write([second]))

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2])

    act(() => first.write(10))

    expect(log).toStrictEqual([3, 2])

    act(() => second.write(3))

    expect(screen.getByText("3")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2, 3])

    act(() => sources.write([second, first, second]))

    expect(screen.getByText("16")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2, 3, 16])

    act(() => first.write(20))

    expect(screen.getByText("26")).toBeInTheDocument()
    expect(log).toStrictEqual([3, 2, 3, 16, 26])
  })
})

describe("lazy-loader", () => {
  it("rejects reads without borrowing the consumer's render owner", () => {
    const log: Array<string> = []

    const source = Signal(1)
    const Content = lazy(() => {
      log.push("loader")
      use(source)
      return Promise.resolve({ default: () => <p>ready</p> })
    })

    expect(() => render(<Content />)).toThrow(
      new Error('Call "use" in the component body instead of a "lazy" loader.'),
    )
    expect(log).toStrictEqual(["loader"])
  })
})

describe("use-memo-factory", () => {
  it("recomputes the memo when a signal read by its factory changes", () => {
    const log: Array<string> = []

    const source = Signal("first")

    const App = () => {
      const value = useMemo(() => {
        const value = use(source)
        log.push(value)
        return value
      }, [])
      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    act(() => source.write("second"))
    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second"])
  })

  it("tracks a returned reader where it is called", () => {
    const log: Array<string> = []

    const tracked = Signal(0)

    const App = () => {
      const read = useMemo(() => {
        log.push("factory")
        return () => use(tracked)
      }, [])
      return <p>{read()}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual(["factory"])

    act(() => tracked.write(1))
    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["factory"])
  })
})

describe("memo-comparator", () => {
  it("rejects a signal read", () => {
    const source = Signal(true)

    const Child = memo(
      () => null,
      () => use(source),
    )

    const { rerender } = render(<Child />)

    expect(() => rerender(<Child />)).toThrow(
      new Error('Cannot call "use" inside a "memo" comparator.'),
    )
  })

  it("keeps reads forbidden during synchronous event dispatch", () => {
    expect.assertions(1)

    const source = Signal(0)

    render(
      <button
        type="button"
        onClick={() => {
          expect(() => use(source)).toThrow(
            new Error('Cannot call "use" inside a "memo" comparator.'),
          )
        }}
      >
        Read
      </button>,
    )
    const button = screen.getByRole("button", { name: "Read" })
    const Child = memo(
      () => null,
      () => {
        button.click()
        return true
      },
    )

    const { rerender } = render(<Child />)

    rerender(<Child />)
  })
})

describe("use-event-callback", () => {
  it("reads current values without subscribing the component or the calling effect", () => {
    const log: Array<string> = []

    const source = Signal(1)
    const effectSource = Signal(10)

    const App = () => {
      log.push("render")
      const read = useEvent(() => use(source))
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
