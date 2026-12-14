import { Signal, untracked } from "@owanturist/signal"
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

import {
  USE_REF_IN_DOM_REF_ERROR,
  USE_REF_IN_EFFECT_CLEANUP_ERROR,
  USE_REF_IN_EFFECT_LISTENER_ERROR,
  USE_REF_IN_EVENT_CALLBACK_ERROR,
  USE_REF_IN_EVENT_HANDLER_ERROR,
  USE_REF_IN_MEMO_COMPARATOR_ERROR,
  USE_REF_IN_MEMO_FACTORY_ERROR,
  USE_REF_IN_READER_ERROR,
  USE_REF_IN_REF_INITIALIZER_ERROR,
  USE_REF_OUTSIDE_RENDER_ERROR,
} from "../fixtures/errors"
import { render, text } from "../helpers"

describe("component-render", () => {
  it("calls the initializer without arguments and retains its value without subscribing", async () => {
    const log: Array<unknown> = []

    const source = Signal(1)
    const tick = Signal(0)

    const App = () => {
      use(tick)
      log.push("render")

      const value = useRef((...args: []) => {
        log.push(args)

        return untracked(source)
      })

      expectTypeOf(value).toEqualTypeOf<number>()
      expectTypeOf(useRef<number>)
        .parameter(0)
        .toEqualTypeOf<number | (() => number)>()

      return <div>{value}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["render", []])

    await act(root, () => {
      source.write(2)
    })
    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["render", []])

    await act(root, () => {
      tick.write(1)
    })
    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["render", [], "render"])

    root.unmount()
  })
})

describe("effect-callback", () => {
  it("rejects calls without executing the initializer", () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(() => {
        log.push("effect")
        expect(() =>
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          useRef(() => {
            log.push("initializer")
            return 1
          }),
        ).toThrow(USE_REF_IN_EFFECT_LISTENER_ERROR)
      }, [])

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual(["effect"])
  })
})

describe("effect-cleanup", () => {
  it("rejects calls without executing the initializer", () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
          expect(() =>
            // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
            useRef(() => {
              log.push("initializer")
              return 1
            }),
          ).toThrow(USE_REF_IN_EFFECT_CLEANUP_ERROR)
        },
        [],
      )

      return null
    }

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual([])

    unmount()

    expect(log).toStrictEqual(["cleanup"])
  })
})

describe("dom-ref-callback", () => {
  it("rejects calls without executing the initializer", () => {
    const log: Array<string> = []

    const Content = () => (
      <p
        ref={() => {
          log.push("ref")
          expect(() =>
            // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
            useRef(() => {
              log.push("initializer")
              return 1
            }),
          ).toThrow(USE_REF_IN_DOM_REF_ERROR)
        }}
      />
    )

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual(["ref"])

    unmount()

    expect(log).toStrictEqual(["ref", "ref"])
  })
})

describe("event-handler", () => {
  it("rejects calls without executing the initializer", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

    const Content = () => (
      <button
        type="button"
        onClick={() => {
          log.push("event")
          expect(() =>
            // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
            useRef(() => {
              log.push("initializer")
              return 1
            }),
          ).toThrow(USE_REF_IN_EVENT_HANDLER_ERROR)
        }}
      >
        Read
      </button>
    )

    render(<Content />)

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "Read" }))

    expect(log).toStrictEqual(["event"])
  })
})

describe("timer-callback", () => {
  it("rejects calls without executing the initializer", () => {
    const log: Array<string> = []

    vi.useFakeTimers()

    const Content = () => {
      setTimeout(() => {
        log.push("timer")
        expect(() =>
          useRef(() => {
            log.push("initializer")
            return 1
          }),
        ).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
      }, 0)

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    vi.runAllTimers()

    expect(log).toStrictEqual(["timer"])

    vi.useRealTimers()
  })
})

describe("promise-continuation", () => {
  it("rejects calls without executing the initializer", async () => {
    const log: Array<string> = []

    let continuation = Promise.resolve()

    const Content = () => {
      continuation = Promise.resolve().then(() => {
        log.push("continuation")
        expect(() =>
          useRef(() => {
            log.push("initializer")
            return 1
          }),
        ).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
      })

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    await continuation

    expect(log).toStrictEqual(["continuation"])
  })
})

describe("standalone-call", () => {
  it("rejects calls without executing the initializer", () => {
    const log: Array<string> = []

    expect(() =>
      useRef(() => {
        log.push("initializer")
        return 1
      }),
    ).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)

    expect(log).toStrictEqual([])
  })
})

describe("render-callback-prop", () => {
  it("retains values in the executing child and resets them after removal", async () => {
    const log: Array<unknown> = []

    const source = Signal(1)
    const visible = Signal(true)

    const Content = ({ read }: { read: (value: number) => number }) => {
      const value = use(source)
      log.push(value)
      return <p>{read(value)}</p>
    }

    const App = () => {
      log.push("parent")
      return use(visible) && <Content read={(value) => useRef(() => value)} />
    }

    const { act } = render(<App />)

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1])

    await act(() => {
      source.write(2)
    })

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1, 2])

    await act(() => {
      visible.write(false)
    })

    expect(screen.queryByText("1")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1, 2, "parent"])

    await act(() => {
      visible.write(true)
    })

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1, 2, "parent", "parent", 2])
  })
})

describe("early-return", () => {
  it("retains preceding values and reinitializes skipped values on reactivation", async () => {
    const log: Array<string> = []

    const active = Signal(false)
    const input = Signal("first")
    const tick = Signal(0)

    const App = () => {
      use(tick)

      const retained = useRef(() => {
        log.push("retained")

        return use(input)
      })

      if (!use(active)) {
        return <div>{retained}</div>
      }

      const conditional = useRef(() => {
        log.push("conditional")

        return use(input)
      })

      return (
        <div>
          {retained}:{conditional}
        </div>
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("first")
    expect(log).toStrictEqual(["retained"])

    await act(root, () => {
      active.write(true)
    })

    expect(text(root)).toBe("first:first")
    expect(log).toStrictEqual(["retained", "conditional"])

    await act(root, () => {
      input.write("second")
      tick.write(1)
    })

    expect(text(root)).toBe("first:first")
    expect(log).toStrictEqual(["retained", "conditional"])

    await act(root, () => {
      active.write(false)
    })

    expect(text(root)).toBe("first")
    expect(log).toStrictEqual(["retained", "conditional"])

    await act(root, () => {
      active.write(true)
    })

    expect(text(root)).toBe("first:second")
    expect(log).toStrictEqual(["retained", "conditional", "conditional"])

    root.unmount()
  })
})

describe("initial", () => {
  it("initializes once and retains the value across renders", async () => {
    const user = userEvent.setup()
    const tick = Signal(0)
    const init = vi.fn(() => Signal(0))

    const App = () => {
      use(tick)

      const count = useRef(init)

      expectTypeOf(count).toEqualTypeOf<Signal<number>>()

      return (
        <button type="button" onClick={() => count.write((value) => value + 1)}>
          count:{use(count)}
        </button>
      )
    }

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("count:0")
    expect(init).toHaveBeenCalledOnce()

    await user.click(screen.getByRole("button", { name: "count:0" }))

    expect(text(root)).toBe("count:1")

    await act(() => {
      tick.write(1)
    })
    expect(text(root)).toBe("count:1")
    expect(init).toHaveBeenCalledOnce()

    unmount()
  })
})

describe("update", () => {
  it("retains undefined without calling the initializer again", async () => {
    const tick = Signal(0)
    const init = vi.fn(() => undefined)

    const App = () => {
      use(tick)
      expect(useRef(init)).toBeUndefined()

      return null
    }

    const root = mount(<App />)

    expect(init).toHaveBeenCalledOnce()

    await act(root, () => {
      tick.write(1)
    })
    expect(init).toHaveBeenCalledOnce()

    root.unmount()
  })

  it("retains a returned function without invoking it", async () => {
    const log: Array<typeof callback> = []

    const tick = Signal(0)
    const callback = vi.fn((value: number) => value + 1)
    const init = vi.fn(() => callback)

    const App = () => {
      use(tick)

      const saved = useRef(init)

      expectTypeOf(saved).toEqualTypeOf<typeof callback>()
      log.push(saved)

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual([callback])
    expect(init).toHaveBeenCalledOnce()
    expect(callback).not.toHaveBeenCalled()

    await act(root, () => {
      tick.write(1)
    })
    expect(log).toStrictEqual([callback, callback])
    expect(init).toHaveBeenCalledOnce()
    expect(callback).not.toHaveBeenCalled()

    root.unmount()
  })
})

describe("branch-change", () => {
  it("initializes afresh after switching away and back", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const input = Signal("first")

    const App = () => {
      if (use(active)) {
        const value = useRef(() => {
          const current = use(input)
          log.push(`init:${current}`)

          return current
        })

        return <div>{value}</div>
      }
      return <div>inactive</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("first")
    expect(log).toStrictEqual(["init:first"])

    await act(root, () => {
      active.write(false)
      input.write("second")
    })

    expect(text(root)).toBe("inactive")
    expect(log).toStrictEqual(["init:first"])

    await act(root, () => {
      active.write(true)
    })

    expect(text(root)).toBe("second")
    expect(log).toStrictEqual(["init:first", "init:second"])

    root.unmount()
  })
})

describe("sibling-hook-change", () => {
  it("retains its value when a sibling effect is removed and reintroduced", async () => {
    const log: Array<string> = []

    const hasEffect = Signal(true)

    const App = () => {
      const value = useRef(() => {
        log.push("initialize")

        return "retained"
      })

      if (use(hasEffect)) {
        useEffect(() => undefined, [])
      }

      return <div>{value}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("retained")
    expect(log).toStrictEqual(["initialize"])

    await act(root, () => {
      hasEffect.write(false)
    })

    expect(text(root)).toBe("retained")
    expect(log).toStrictEqual(["initialize"])

    await act(root, () => {
      hasEffect.write(true)
    })

    expect(text(root)).toBe("retained")
    expect(log).toStrictEqual(["initialize"])

    root.unmount()
  })
})

describe("keyed-loop", () => {
  it("reinitializes only the conditional hook inside the reactivated item", async () => {
    const log: Array<string> = []

    const first = { id: "first", active: Signal(true), value: Signal(1) }
    const second = { id: "second", active: Signal(true), value: Signal(2) }
    const items = [first, second]

    const Content = () => (
      <p role="status">
        {items.map(({ id, active, value }) =>
          keyed(id, () => {
            if (use(active)) {
              const retained = useRef(() => {
                const initial = use(value)
                log.push(`${id}:${initial}`)

                return initial
              })

              return (
                <span>
                  {id}:{retained}|
                </span>
              )
            }

            return <span>{id}:inactive|</span>
          }),
        )}
      </p>
    )

    const { act } = render(<Content />)

    expect(screen.getByRole("status")).toHaveTextContent("first:1|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2"])

    await act(() => first.active.write(false))

    expect(screen.getByRole("status")).toHaveTextContent("first:inactive|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2"])

    await act(() => {
      first.value.write(10)
      second.value.write(20)
    })

    expect(screen.getByRole("status")).toHaveTextContent("first:inactive|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2"])

    await act(() => first.active.write(true))

    expect(screen.getByRole("status")).toHaveTextContent("first:10|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2", "first:10"])
  })
})

describe("errors", () => {
  it("restores render tracking after a caught initializer failure", async () => {
    const log: Array<unknown> = []

    const source = Signal(0)
    const failure = new Error("init failed")

    const App = () => {
      try {
        useRef(() => {
          throw failure
        })
      } catch (error) {
        log.push(error)
      }
      const value = use(source)
      log.push(value)
      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual([failure, 0])

    await act(() => source.write(1))

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual([failure, 0, 1])
  })

  it("recovers from an initializer failure when incoming props change", async () => {
    const log: Array<number> = []

    const value = Signal(0)

    const Content = ({ value }: { value: number }) => {
      const initial = useRef(() => {
        log.push(value)
        if (value === 0) {
          throw new Error("init failed")
        }
        return value
      })
      return <p>{initial}</p>
    }

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content value={use(value)} />
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([0])

    await act(() => value.write(1))

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual([0, 1])
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("rejects registration before running the initializer", () => {
    const initializer = vi.fn(() => "value")

    const App = () =>
      use(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a reader.
        return useRef(initializer)
      })

    expect(() => render(<App />)).toThrow(USE_REF_IN_READER_ERROR)
    expect(initializer).not.toHaveBeenCalled()
  })
})

describe("readable-read", () => {
  it("rejects registration without a rendering component owner", () => {
    const log: Array<unknown> = []

    const title = {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: Exercise a forbidden hook call in the readable protocol.
      read() {
        useRef(() => {
          log.push("init")
          return { value: "retained" }
        })
        return "ready"
      },
    }

    expect(() =>
      render(
        <button type="button" title={title}>
          preview
        </button>,
      ),
    ).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
    expect(log).toStrictEqual([])
  })

  it("rejects registration without running the initializer inside a signal read", () => {
    const log: Array<unknown> = []

    const App = () => (
      <p>
        {use({
          // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: Exercise a forbidden hook call in the readable protocol.
          read() {
            log.push("read")
            const saved = useRef(() => {
              log.push("init")
              return { value: "retained" }
            })
            return saved.value
          },
        })}
      </p>
    )

    expect(() => render(<App />)).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
    expect(log).toStrictEqual(["read"])
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("rejects registration inside a retained initializer", () => {
    const log: Array<unknown> = []

    const App = () => {
      useRef(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
        useRef(() => {
          log.push("init")
          return { value: "retained" }
        })
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(USE_REF_IN_REF_INITIALIZER_ERROR)
    expect(log).toStrictEqual([])
  })
})

describe("lazy-loader", () => {
  it("rejects registration without a rendering component owner", () => {
    const log: Array<unknown> = []

    const Content = lazy(() => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
      useRef(() => {
        log.push("init")
        return { value: "retained" }
      })
      return Promise.resolve({ default: () => null })
    })

    expect(() => render(<Content />)).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
    expect(log).toStrictEqual([])
  })
})

describe("error-fallback-callback", () => {
  it("initializes once across fallback renders", async () => {
    const log: Array<string> = []

    const source = Signal("first")

    const Broken = () => {
      throw new Error("Failed.")
    }

    const { act } = render(
      <ErrorBoundary
        fallback={() => {
          const value = useRef(() => {
            log.push("init")
            return use(source)
          })

          return (
            <p>
              {value}:{use(source)}
            </p>
          )
        }}
      >
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByText("first:first")).toBeInTheDocument()
    expect(log).toStrictEqual(["init"])

    await act(() => source.write("second"))

    expect(screen.getByText("first:second")).toBeInTheDocument()
    expect(log).toStrictEqual(["init"])
  })
})

describe("use-memo-factory", () => {
  it("rejects nested registration", () => {
    const initializer = vi.fn(() => undefined)

    const App = () => {
      useMemo(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a memo factory.
        return useRef(initializer)
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_REF_IN_MEMO_FACTORY_ERROR)
    expect(initializer).not.toHaveBeenCalled()
  })
})

describe("memo-comparator", () => {
  it("rejects before invoking the initializer", async () => {
    const initialize = vi.fn(() => true)
    const Child = memo(
      () => null,
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
      () => useRef(initialize),
    )

    const { rerender } = render(<Child />)

    await expect(rerender(<Child />)).rejects.toThrow(USE_REF_IN_MEMO_COMPARATOR_ERROR)
    expect(initialize).not.toHaveBeenCalled()
  })
})

describe("use-event-callback", () => {
  it("rejects registration in a committed event", () => {
    const work = vi.fn(() => undefined)

    const App = () => {
      const invoke = useEvent(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a committed event.
        return useRef(work)
      })
      useEffect(() => {
        invoke()
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_REF_IN_EVENT_CALLBACK_ERROR)
    expect(work).not.toHaveBeenCalled()
  })
})
