import { type Monitor, type ReadableSignal, Signal } from "@owanturist/signal"
import { SuspenseBoundary, act, lazy, mount, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { transformHooks } from "../../compiler/transform"
import { readSignal } from "../fixtures/uncompiled"
import { render, text } from "../helpers"

describe("component-render", () => {
  it("restores the untracked monitor when a render throws", ({ monitor }) => {
    const source = Signal(1)

    const App = () => {
      use(source)
      throw new Error("render failed")
    }

    expect(() => mount(<App />)).toThrow("render failed")
    expect(use((current) => current)).toBe(monitor)
    expect(use(source)).toBe(1)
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
  it("keeps initializer reads untracked and restores render tracking afterwards", ({ monitor }) => {
    const log: Array<string> = []

    const source = Signal(1)
    const tick = Signal(0)

    const App = () => {
      const value = useRef(() => {
        expect(use((current) => current)).toBe(monitor)
        log.push(`init:${use(source)}`)

        return use(source)
      })

      log.push(`render:${use(tick)}`)

      return <div>{value}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["init:1", "render:0"])

    act(root, () => {
      source.write(2)
    })

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["init:1", "render:0"])

    act(root, () => {
      tick.write(1)
    })

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["init:1", "render:0", "render:1"])

    root.unmount()
  })
})

describe("dom-ref-callback", () => {
  it("masks an enclosing effect's monitor when mounting a separate root", ({ monitor }) => {
    const log: Array<unknown> = []

    const source = Signal(0)

    const App = () => {
      useEffect(() => {
        log.push("effect")

        const { unmount } = render(
          <p
            ref={() => {
              log.push(
                use((current) => current),
                use(source),
              )
            }}
          >
            ready
          </p>,
        )

        return unmount
      }, [])

      return null
    }

    const { act, unmount } = render(<App />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect", monitor, 0])

    act(() => {
      source.write(1)
    })

    expect(log).toStrictEqual(["effect", monitor, 0])

    unmount()

    expect(log).toStrictEqual(["effect", monitor, 0, monitor, 1])
  })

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
})

describe("event-handler", () => {
  it("returns the current value without subscribing the component", async ({ monitor }) => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const source = Signal(1)

    const App = () => {
      log.push("render")

      return (
        <button
          type="button"
          onClick={() => {
            expect(use((current) => current)).toBe(monitor)
            log.push(`click:${use(source)}`)
          }}
        >
          read
        </button>
      )
    }

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("read")
    expect(log).toStrictEqual(["render"])

    await user.click(screen.getByRole("button", { name: "read" }))

    expect(log).toStrictEqual(["render", "click:1"])

    act(() => {
      source.write(2)
    })

    expect(log).toStrictEqual(["render", "click:1"])

    await user.click(screen.getByRole("button", { name: "read" }))

    expect(log).toStrictEqual(["render", "click:1", "click:2"])

    unmount()
  })
})

describe("timer-callback", () => {
  it("leaves reads in timers created during render untracked", ({ monitor }) => {
    const log: Array<string> = []

    vi.useFakeTimers()

    const source = Signal(1)

    const App = () => {
      log.push("render")
      setTimeout(() => {
        expect(use((current) => current)).toBe(monitor)
        log.push(`timer:${use(source)}`)
      }, 0)

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render"])

    vi.runAllTimers()

    expect(log).toStrictEqual(["render", "timer:1"])

    act(root, () => {
      source.write(2)
    })

    expect(log).toStrictEqual(["render", "timer:1"])

    root.unmount()
    vi.useRealTimers()
  })

  it("keeps reads in timers untracked while synchronous reads subscribe", ({ monitor }) => {
    const log: Array<string> = []

    vi.useFakeTimers()

    const source = Signal(0)
    const later = Signal(10)

    const App = () => {
      log.push("render")
      useEffect(() => {
        log.push(`effect:${use(source)}`)

        const timer = setTimeout(() => {
          expect(use((current) => current)).toBe(monitor)
          log.push(`timer:${use(later)}`)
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
})

describe("promise-continuation", () => {
  it("leaves reads in promises created during render untracked", async ({ monitor }) => {
    const log: Array<string> = []

    const source = Signal(1)
    const tick = Signal(0)

    const App = () => {
      log.push(`render:${use(tick)}`)
      Promise.resolve().then(() => {
        expect(use((current) => current)).toBe(monitor)
        log.push(`promise:${use(source)}`)
      })

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render:0"])

    await Promise.resolve()

    expect(log).toStrictEqual(["render:0", "promise:1"])

    act(root, () => {
      source.write(2)
    })

    expect(log).toStrictEqual(["render:0", "promise:1"])

    act(root, () => {
      tick.write(1)
    })
    await Promise.resolve()

    expect(log).toStrictEqual(["render:0", "promise:1", "render:1", "promise:2"])

    root.unmount()
  })

  it("keeps reads after await untracked while synchronous reads subscribe", async ({ monitor }) => {
    const log: Array<string> = []

    const source = Signal(0)
    const later = Signal(10)

    const App = () => {
      log.push("render")
      useEffect(() => {
        log.push(`effect:${use(source)}`)
        ;(async () => {
          await Promise.resolve()
          expect(use((current) => current)).toBe(monitor)
          log.push(`later:${use(later)}`)
        })()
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
})

describe("standalone-call", () => {
  it("returns the current value", () => {
    const source = Signal(1)

    expect(use(source)).toBe(1)
    expectTypeOf(use(source)).toEqualTypeOf<number>()

    source.write(2)

    expect(use(source)).toBe(2)
  })

  it.for([{ value: undefined }, { value: null }, { value: "metadata" }])(
    "supplies the untracked monitor and ignores noncallable then metadata: $value",
    ({ value: then }, { monitor }) => {
      const log: Array<Monitor> = []

      const source = {
        then,
        read(current: Monitor) {
          log.push(current)

          return 42
        },
      }
      const value = use(source)

      expect(value).toBe(42)
      expectTypeOf(value).toEqualTypeOf<number>()
      expect(log).toStrictEqual([monitor])
    },
  )
})

describe("render-callback-prop", () => {
  it.each([
    { storage: "model", retain: (source: Signal<number>) => source },
    {
      storage: "parent ref",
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
  it("subscribes the rendering component through a nested read", () => {
    const log: Array<string> = []

    const value = Signal("first")
    const source: ReadableSignal<string> = {
      read() {
        return use(value)
      },
    }

    const App = () => {
      log.push("render")

      return <p>{use(source)}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    act(() => value.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])
  })

  it("subscribes the signal child through a nested read without rendering its parent", () => {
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

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "read"])

    act(() => value.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "read", "read"])
  })

  it("subscribes nested and explicit monitor reads to the property binding", () => {
    const log: Array<string> = []

    const tracked = Signal("first")
    const ambient = Signal("old")
    const source: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")

        return [tracked.read(monitor), use(ambient)].join(":")
      },
    }

    const App = () => {
      log.push("render")

      return (
        <button type="button" title={source}>
          preview
        </button>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "first:old")
    expect(log).toStrictEqual(["render", "read"])

    act(() => ambient.write("new"))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "first:new")
    expect(log).toStrictEqual(["render", "read", "read"])

    act(() => tracked.write("second"))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "second:new")
    expect(log).toStrictEqual(["render", "read", "read", "read"])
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
  it("reads untracked without subscribing the first lazy consumer", async () => {
    const log: Array<string> = []

    const source = Signal("first")
    const Loaded = () => {
      log.push("loaded")
      return <p>ready</p>
    }
    const Content = lazy(() => {
      log.push(use(source))
      return Promise.resolve({ default: Loaded })
    })

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    await act(async () => undefined)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "loaded"])

    act(() => source.write("second"))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "loaded"])
  })
})
