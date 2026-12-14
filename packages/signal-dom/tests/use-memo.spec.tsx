import { Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  type Node,
  SuspenseBoundary,
  createContext,
  keyed,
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

import { deferred, render } from "./helpers"
import { USE_MEMO_IN_MEMO_FACTORY_ERROR } from "./fixtures/errors"
import { Memo } from "./fixtures/uncompiled"

const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["tests/use-memo.spec.tsx:292:9","memo"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)
const USE_MEMO_IN_READER_ERROR = new Error('Cannot call "useMemo" inside a "use" reader callback.')
const USE_MEMO_IN_REF_INITIALIZER_ERROR = new Error(
  'Cannot call "useMemo" inside a "useRef" initializer.',
)
const USE_MEMO_OUTSIDE_RENDER_ERROR = new Error('Call "useMemo" only while a component renders.')
const USE_MEMO_IN_EFFECT_LISTENER_ERROR = new Error(
  'Cannot call "useMemo" inside a "useEffect" listener.',
)
const USE_MEMO_IN_EFFECT_CLEANUP_ERROR = new Error(
  'Cannot call "useMemo" inside a "useEffect" cleanup.',
)
const USE_MEMO_IN_DOM_REF_ERROR = new Error('Cannot call "useMemo" inside a DOM "ref" callback.')
const USE_MEMO_IN_EVENT_HANDLER_ERROR = new Error(
  'Cannot call "useMemo" inside a JSX event handler.',
)
const UNCOMPILED_USE_MEMO_ERROR = new Error(
  'The "useMemo" hook requires the signal-dom hooks compiler.',
)
const MISSING_USE_MEMO_DEPENDENCIES_ERROR = new Error(
  'The "useMemo" hook requires a dependency array.',
)
const USE_MEMO_IN_MEMO_COMPARATOR_ERROR = new Error(
  'Cannot call "useMemo" inside a "memo" comparator.',
)
const USE_MEMO_IN_EVENT_CALLBACK_ERROR = new Error(
  'Cannot call "useMemo" inside a "useEvent" callback.',
)

describe("component-render", () => {
  it("returns the factory result and passes no arguments", () => {
    const log: Array<unknown> = []

    const App = () => {
      const value = useMemo((...args: []) => {
        log.push(args)
        return 42
      }, [])
      expectTypeOf(value).toEqualTypeOf<number>()

      return <p>{value}</p>
    }

    render(<App />)

    expect(screen.getByText("42")).toBeInTheDocument()
    expect(log).toStrictEqual([[]])
  })
})

describe("update", () => {
  it("retains a returned function until its dependencies change", async () => {
    const tick = Signal(0)
    const source = Signal(1)
    const callbacks: Array<() => number> = []

    const App = () => {
      use(tick)
      const value = use(source)
      const callback = useMemo(() => {
        const doubled = value * 2
        return () => doubled
      }, [value])
      callbacks.push(callback)
      return null
    }

    const { act } = render(<App />)

    expect(callbacks).toHaveLength(1)
    expect(callbacks[0]!()).toBe(2)

    await act(() => tick.write(1))
    expect(callbacks[1]).toBe(callbacks[0])

    await act(() => source.write(2))
    expect(callbacks[2]).not.toBe(callbacks[0])
    expect(callbacks[2]!()).toBe(4)
  })
})

describe("dependency-change", () => {
  it("recomputes when dependencies return to an earlier committed value", async () => {
    const log: Array<string> = []

    const source = Signal("A")

    const App = () => {
      const input = use(source)
      const value = useMemo(() => {
        log.push(input)
        return input
      }, [input])

      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["A"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("A")

    await act(() => source.write("B"))
    expect(log).toStrictEqual(["A", "B"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("B")

    await act(() => source.write("A"))
    expect(log).toStrictEqual(["A", "B", "A"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("A")
  })

  it("retries on promise settlement and recomputes for each dependency independently", async () => {
    const log: Array<string> = []

    const label = Signal("a")
    const source = Signal("first")
    const provided = Signal("before")
    const tick = Signal(0)
    const Value = createContext<string>()
    const { promise, resolve } = deferred<string>()

    const Content = ({ prefix }: { prefix: string }) => {
      const value = useMemo(() => {
        const inputs = `${prefix}:${use(source)}:${use(Value)}`
        log.push(inputs)
        return `${inputs}:${use(promise)}`
      }, [prefix])

      return (
        <p>
          {value}:{use(tick)}
        </p>
      )
    }
    const App = () => (
      <Value value={use(provided)}>
        <SuspenseBoundary fallback="loading">
          <Content prefix={use(label)} />
        </SuspenseBoundary>
      </Value>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["a:first:before"])
    expect(screen.queryByRole("paragraph")).not.toBeInTheDocument()
    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      resolve("ready")
      await promise
    })
    expect(log).toStrictEqual(["a:first:before", "a:first:before"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("a:first:before:ready:0")

    await act(() => tick.write(1))
    expect(log).toStrictEqual(["a:first:before", "a:first:before"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("a:first:before:ready:1")

    await act(() => label.write("b"))
    expect(log).toStrictEqual(["a:first:before", "a:first:before", "b:first:before"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("b:first:before:ready:1")

    await act(() => source.write("second"))
    expect(log).toStrictEqual([
      "a:first:before",
      "a:first:before",
      "b:first:before",
      "b:second:before",
    ])
    expect(screen.getByRole("paragraph")).toHaveTextContent("b:second:before:ready:1")

    await act(() => provided.write("after"))
    expect(log).toStrictEqual([
      "a:first:before",
      "a:first:before",
      "b:first:before",
      "b:second:before",
      "b:second:after",
    ])
    expect(screen.getByRole("paragraph")).toHaveTextContent("b:second:after:ready:1")
  })

  it("compares copied dependency values and length with Object.is", async () => {
    const log: Array<string> = []

    const tick = Signal(0)
    const dependencies = [Number.NaN, 0]

    const App = () => {
      use(tick)
      // biome-ignore lint/correctness/useExhaustiveDependencies: intentionally mutate and reuse the same array.
      useMemo(() => log.push("compute"), dependencies)

      return null
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["compute"])

    await act(() => tick.write(1))
    expect(log).toStrictEqual(["compute"])

    dependencies[1] = -0
    await act(() => tick.write(2))
    expect(log).toStrictEqual(["compute", "compute"])

    dependencies.pop()
    await act(() => tick.write(3))
    expect(log).toStrictEqual(["compute", "compute", "compute"])
  })

  it("snapshots indexed dependencies when the array supplies its own iterator", async () => {
    const tick = Signal(0)
    const dependencies = [1]
    dependencies[Symbol.iterator] = () => [2].values()

    const App = () => {
      use(tick)
      // biome-ignore lint/correctness/useExhaustiveDependencies: exercise the same array on both renders.
      const value = useMemo(() => dependencies[0], dependencies)

      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("1")).toBeInTheDocument()

    dependencies[0] = 2
    await act(() => tick.write(1))
    expect(screen.getByText("2")).toBeInTheDocument()
  })
})

describe("if-else", () => {
  it("recomputes when its skipped branch becomes active again", async () => {
    const log: Array<string> = []

    const active = Signal(true)

    const App = () => {
      useMemo(() => log.push("retained"), [])

      if (use(active)) {
        useMemo(() => log.push("compute"), [])
      }

      return null
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["retained", "compute"])
    await act(() => active.write(false))
    expect(log).toStrictEqual(["retained", "compute"])
    await act(() => active.write(true))
    expect(log).toStrictEqual(["retained", "compute", "compute"])
  })
})

describe("unkeyed-loop", () => {
  it("rejects repeated calls at one unkeyed call site", () => {
    const App = () => {
      for (const value of [1, 2]) {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Trigger a duplicate hook registration in an unkeyed loop.
        useMemo(() => value, [])
      }

      return null
    }

    expect(() => render(<App />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
  })
})

describe("keyed-loop", () => {
  it("reuses each key across reorder and recomputes removed keys when readded", async () => {
    const log: Array<string> = []

    const items = Signal<ReadonlyArray<string>>(["a", "b"])

    const App = () =>
      use(items).map((item) =>
        keyed(item, () => {
          const label = useMemo(() => {
            log.push(item)
            return item.toUpperCase()
          }, [])
          return <span>{label}</span>
        }),
      )

    const { act, container } = render(<App />)

    expect(container).toHaveTextContent("AB")
    expect(log).toStrictEqual(["a", "b"])
    await act(() => items.write(["b", "a"]))
    expect(container).toHaveTextContent("BA")
    expect(log).toStrictEqual(["a", "b"])
    await act(() => items.write(["b"]))
    expect(container).toHaveTextContent("B")
    await act(() => items.write(["a", "b"]))
    expect(container).toHaveTextContent("AB")
    expect(log).toStrictEqual(["a", "b", "a"])
  })

  it("invalidates only the affected key and disconnects removed keys", async () => {
    const log: Array<string> = []

    const first = Signal("A")
    const second = Signal("B")
    const a = { id: "a", label: first }
    const b = { id: "b", label: second }
    const items = Signal([a, b])

    const App = () => {
      log.push("render")
      return use(items).map((item) =>
        keyed(item.id, () => {
          const label = useMemo(() => {
            log.push(item.id)
            return use(item.label)
          }, [])
          return <span>{label}</span>
        }),
      )
    }

    const { act, container } = render(<App />)

    expect(container).toHaveTextContent("AB")
    expect(log).toStrictEqual(["render", "a", "b"])

    await act(() => second.write("C"))
    expect(container).toHaveTextContent("AC")
    expect(log).toStrictEqual(["render", "a", "b", "render", "b"])

    await act(() => items.write([b]))
    expect(container).toHaveTextContent("C")
    expect(log).toStrictEqual(["render", "a", "b", "render", "b", "render"])

    await act(() => first.write("unused"))
    expect(log).toStrictEqual(["render", "a", "b", "render", "b", "render"])
  })
})

describe("cancellation", () => {
  it("keeps the committed cache when a replacement factory run suspends", async () => {
    const log: Array<string> = []

    const label = Signal("first")
    const pending = deferred<string>()

    const App = () => {
      const input = use(label)
      const value = useMemo(() => {
        log.push(input)
        if (input === "pending") {
          use(pending.promise)
        }
        return input
      }, [input])

      return <p>{value}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback="loading">
        <App />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])
    await act(() => label.write("pending"))
    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "pending"])
    await act(() => label.write("first"))
    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "pending"])
  })

  it("retries suspended content when a reused memo is invalidated", async () => {
    const source = Signal("first")
    const suspend = Signal(false)
    const pending = deferred<never>()

    const App = () => {
      const value = useMemo(() => use(source), [])
      if (use(suspend) && value === "first") {
        use(pending.promise)
      }
      return <p>{value}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback="loading">
        <App />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("first")).toBeInTheDocument()

    await act(() => suspend.write(true))
    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() => source.write("second"))
    expect(screen.getByText("second")).toBeInTheDocument()
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("rejects registration before running the factory", () => {
    const factory = vi.fn(() => 1)

    const App = () =>
      use(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a reader.
        return useMemo(factory, [])
      })

    expect(() => render(<App />)).toThrow(USE_MEMO_IN_READER_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("rejects registration before running the factory", () => {
    const factory = vi.fn(() => 1)

    const App = () =>
      useRef(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a ref initializer.
        return useMemo(factory, [])
      })

    expect(() => render(<App />)).toThrow(USE_MEMO_IN_REF_INITIALIZER_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })
})

describe("use-memo-factory", () => {
  it("rejects direct nested registration before running the inner factory", () => {
    const inner = vi.fn(() => 1)

    const App = () => (
      <p>
        {useMemo(() => {
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a memo factory.
          return useMemo(inner, [])
        }, [])}
      </p>
    )

    expect(() => render(<App />)).toThrow(USE_MEMO_IN_MEMO_FACTORY_ERROR)
    expect(inner).not.toHaveBeenCalled()
  })
})

describe("standalone-call", () => {
  it("rejects registration before running the factory", () => {
    const factory = vi.fn(() => 1)

    expect(() => useMemo(factory, [])).toThrow(USE_MEMO_OUTSIDE_RENDER_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })
})

describe("effect-callback", () => {
  it("rejects registration in an effect listener", () => {
    const factory = vi.fn(() => 1)

    const App = () => {
      useEffect(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
        useMemo(factory, [])
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_MEMO_IN_EFFECT_LISTENER_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })
})

describe("effect-cleanup", () => {
  it("rejects registration in effect cleanup", () => {
    const factory = vi.fn(() => 1)

    const App = () => {
      useEffect(
        () => () => {
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
          useMemo(factory, [])
        },
        [],
      )
      return null
    }

    const root = mount(<App />)

    expect(() => root.unmount()).toThrow(USE_MEMO_IN_EFFECT_CLEANUP_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })
})

describe("dom-ref-callback", () => {
  it("rejects registration in a native ref callback", () => {
    const factory = vi.fn(() => 1)

    expect(() =>
      render(
        <p
          ref={() => {
            // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
            useMemo(factory, [])
          }}
        />,
      ),
    ).toThrow(USE_MEMO_IN_DOM_REF_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })
})

describe("event-handler", () => {
  it("rejects registration in a JSX event handler", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

    render(
      <button
        type="button"
        onClick={() => {
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          expect(() => useMemo(() => log.push("compute"), [])).toThrow(
            USE_MEMO_IN_EVENT_HANDLER_ERROR,
          )
          log.push("click")
        }}
      >
        Read
      </button>,
    )

    expect(log).toStrictEqual([])
    await user.click(screen.getByRole("button", { name: "Read" }))
    expect(log).toStrictEqual(["click"])
  })
})

describe("render-callback-prop", () => {
  it("retains the executing child's cached value", async () => {
    const log: Array<string> = []

    const tick = Signal(0)

    const Child = ({ show }: { show: () => Node }) => {
      use(tick)
      return show()
    }
    const App = () => (
      <Child
        show={() =>
          useMemo(() => {
            log.push("compute")
            return <p>ready</p>
          }, [])
        }
      />
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["compute"])
    await act(() => tick.write(1))
    expect(log).toStrictEqual(["compute"])
  })
})

describe("error-fallback-callback", () => {
  it("can compute a fallback from the thrown error", () => {
    const Content = () => {
      throw new Error("failed")
    }

    render(
      <ErrorBoundary fallback={({ error }) => <p>{useMemo(() => String(error), [error])}</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("Error: failed")).toBeInTheDocument()
  })
})

describe("without-compiler", () => {
  it("requires a generated identity even while rendering", () => {
    expect(() => render(<Memo />)).toThrow(UNCOMPILED_USE_MEMO_ERROR)
  })
})

describe("unmount", () => {
  it("does not invoke a returned function on unmount", () => {
    const callback = vi.fn()

    const App = () => {
      useMemo(() => callback, [])
      return null
    }

    const { unmount } = render(<App />)

    expect(callback).not.toHaveBeenCalled()

    unmount()
    expect(callback).not.toHaveBeenCalled()
  })

  it("starts with a fresh cache when its component remounts", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const source = Signal("first")

    const Child = () => {
      useMemo(() => log.push(use(source)), [])
      return null
    }
    const child = <Child />
    const App = () => (use(active) ? child : null)

    const { act } = render(<App />)

    expect(log).toStrictEqual(["first"])
    await act(() => active.write(false))
    expect(log).toStrictEqual(["first"])
    await act(() => source.write("second"))
    expect(log).toStrictEqual(["first"])
    await act(() => active.write(true))
    expect(log).toStrictEqual(["first", "second"])
  })
})

describe("errors", () => {
  it("rejects non-array dependencies before running the factory", () => {
    const factory = vi.fn(() => 1)
    const args = [factory, "invalid"] as const

    const App = () => {
      // @ts-expect-error exercise invalid JavaScript dependencies.
      return useMemo(...args)
    }

    expect(() => render(<App />)).toThrow(MISSING_USE_MEMO_DEPENDENCIES_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })

  it("retries a failed factory when a signal it read changes", async () => {
    const source = Signal(false)

    const App = () => {
      const value = useMemo(() => {
        if (!use(source)) {
          throw new Error("failed")
        }
        return "ready"
      }, [])
      return <p>{value}</p>
    }

    const { act } = render(
      <ErrorBoundary fallback="failed">
        <App />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()

    await act(() => source.write(true))
    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it("retries failed content when a cached memo is invalidated", async () => {
    const source = Signal(false)
    const active = Signal(false)

    const App = () => {
      const ready = useMemo(() => use(source), [])
      if (use(active) && !ready) {
        throw new Error("failed")
      }
      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback="failed">
        <App />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()

    await act(() => active.write(true))
    expect(screen.getByText("failed")).toBeInTheDocument()

    await act(() => source.write(true))
    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it("retries a locally caught factory failure when its tracked read changes", async () => {
    const source = Signal(false)

    const App = () => {
      try {
        const value = useMemo(() => {
          if (!use(source)) {
            throw new Error("failed")
          }
          return "ready"
        }, [])
        return <p>{value}</p>
      } catch {
        return <p>failed</p>
      }
    }

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()

    await act(() => source.write(true))
    expect(screen.getByText("ready")).toBeInTheDocument()
  })
})

describe("signal-write", () => {
  it("coalesces a tracked write and an explicit dependency change", async () => {
    const log: Array<string> = []

    const source = Signal("first")
    const label = Signal("a")

    const App = () => {
      const prefix = use(label)
      const value = useMemo(() => {
        const result = `${prefix}:${use(source)}`
        log.push(result)
        return result
      }, [prefix])

      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("a:first")).toBeInTheDocument()
    expect(log).toStrictEqual(["a:first"])

    await act(() => {
      source.write("second")
      label.write("b")
    })
    expect(screen.getByText("b:second")).toBeInTheDocument()
    expect(log).toStrictEqual(["a:first", "b:second"])
  })

  it("replaces tracked reads when factory branching changes", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const first = Signal("first")
    const second = Signal("second")

    const App = () => {
      log.push("render")
      return (
        <p>
          {useMemo(() => {
            if (use(active)) {
              return use(first)
            }
            return use(second)
          }, [])}
        </p>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    await act(() => active.write(false))
    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])

    await act(() => first.write("unused"))
    expect(log).toStrictEqual(["render", "render"])

    await act(() => second.write("updated"))
    expect(screen.getByText("updated")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render"])
  })

  it("tracks only the signals reached by a factory loop", async () => {
    const log: Array<string> = []

    const first = Signal("a")
    const second = Signal("b")
    const items = Signal([first, second])

    const App = () => {
      const value = useMemo(() => {
        const parts: Array<string> = []
        for (const item of use(items)) {
          parts.push(use(item))
        }
        const result = parts.join("")
        log.push(result)
        return result
      }, [])

      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("ab")).toBeInTheDocument()
    expect(log).toStrictEqual(["ab"])

    await act(() => items.write([second]))
    expect(screen.getByText("b")).toBeInTheDocument()
    expect(log).toStrictEqual(["ab", "b"])

    await act(() => first.write("unused"))
    expect(log).toStrictEqual(["ab", "b"])

    await act(() => second.write("c"))
    expect(screen.getByText("c")).toBeInTheDocument()
    expect(log).toStrictEqual(["ab", "b", "c"])
  })
})

describe("early-return", () => {
  it("disconnects skipped memos and reads the latest value when reached again", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const source = Signal("first")

    const App = () => {
      log.push("render")
      if (!use(active)) {
        return null
      }
      const value = useMemo(() => use(source), [])
      return <p>{value}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    await act(() => active.write(false))
    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])

    await act(() => source.write("second"))
    expect(log).toStrictEqual(["render", "render"])

    await act(() => active.write(true))
    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render"])
  })
})

describe("memo-comparator", () => {
  it("rejects before invoking the factory", async () => {
    const factory = vi.fn(() => true)
    const Child = memo(
      () => null,
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
      () => useMemo(factory, []),
    )

    const { rerender } = render(<Child />)

    await expect(rerender(<Child />)).rejects.toThrow(USE_MEMO_IN_MEMO_COMPARATOR_ERROR)
    expect(factory).not.toHaveBeenCalled()
  })
})

describe("use-event-callback", () => {
  it("rejects registration in a committed event", () => {
    const work = vi.fn(() => undefined)

    const App = () => {
      const invoke = useEvent(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a committed event.
        return useMemo(work, [])
      })
      useEffect(() => {
        invoke()
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_MEMO_IN_EVENT_CALLBACK_ERROR)
    expect(work).not.toHaveBeenCalled()
  })
})
