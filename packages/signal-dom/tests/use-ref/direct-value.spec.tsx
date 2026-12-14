import { Signal } from "@owanturist/signal"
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
import { Ref } from "../fixtures/uncompiled"
import { render, text } from "../helpers"

const UNCOMPILED_USE_REF_ERROR = new Error(
  'The "useRef" hook requires the signal-dom hooks compiler.',
)
const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["tests/use-ref/direct-value.spec.tsx:254:9","ref"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)

describe("effect-callback", () => {
  it("rejects calls outside component rendering", () => {
    const App = () => {
      useEffect(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
        useRef(1)
      }, [])

      return <div />
    }

    expect(() => mount(<App />)).toThrow(USE_REF_IN_EFFECT_LISTENER_ERROR)
  })
})

describe("effect-cleanup", () => {
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          expect(() => useRef(1)).toThrow(USE_REF_IN_EFFECT_CLEANUP_ERROR)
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
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    const Content = () => (
      <p
        ref={() => {
          log.push("ref")
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          expect(() => useRef(1)).toThrow(USE_REF_IN_DOM_REF_ERROR)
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
  it("rejects calls outside component rendering", async () => {
    const log: Array<unknown> = []

    const user = userEvent.setup()
    const App = () => (
      <button
        type="button"
        onClick={() => {
          try {
            // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
            useRef(1)
          } catch (error) {
            log.push(error)
          }
        }}
      >
        click me
      </button>
    )

    const { unmount } = render(<App />)

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "click me" }))

    expect(log).toStrictEqual([USE_REF_IN_EVENT_HANDLER_ERROR])

    unmount()
  })
})

describe("timer-callback", () => {
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    vi.useFakeTimers()

    const Content = () => {
      setTimeout(() => {
        log.push("timer")
        expect(() => useRef(1)).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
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
  it("rejects calls outside component rendering", async () => {
    const log: Array<string> = []

    let continuation = Promise.resolve()

    const Content = () => {
      continuation = Promise.resolve().then(() => {
        log.push("continuation")
        expect(() => useRef(1)).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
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
  it("rejects calls outside component rendering", () => {
    expect(() => useRef(1)).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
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
      return use(visible) && <Content read={(value) => useRef(value)} />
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

describe("without-compiler", () => {
  it("reports the compiler requirement", () => {
    expect(() => mount(<Ref />)).toThrow(UNCOMPILED_USE_REF_ERROR)
  })
})

describe("unkeyed-loop", () => {
  it("rejects duplicate call identities", () => {
    const App = () => {
      for (const value of [1, 2]) {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Trigger a duplicate hook registration in an unkeyed loop.
        useRef(value)
      }

      return <div />
    }

    expect(() => mount(<App />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
  })
})

describe("update", () => {
  it("retains object identity and mutations across renders", async () => {
    const tick = Signal(0)
    const refs: Array<{ current: number }> = []

    const App = () => {
      use(tick)

      const ref = useRef({ current: 0 })

      expectTypeOf(ref).toEqualTypeOf<{ current: number }>()
      ref.current += 1
      refs.push(ref)

      return <div>{ref.current}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("1")
    expect(refs).toStrictEqual([{ current: 1 }])

    await act(root, () => {
      tick.write(1)
    })

    expect(text(root)).toBe("2")
    expect(refs).toHaveLength(2)
    expect(refs[0]).toBe(refs[1])

    root.unmount()
  })

  it.each([0, false, "", null, undefined, 42])(
    "retains %s when later arguments change",
    async (initial) => {
      const input = Signal<unknown>(initial)
      const values: Array<unknown> = []

      const App = () => {
        values.push(useRef(use(input)))

        return null
      }

      const root = mount(<App />)

      expect(values).toStrictEqual([initial])

      await act(root, () => {
        input.write("changed")
      })
      expect(values).toStrictEqual([initial, initial])

      root.unmount()
    },
  )
})

describe("if-else", () => {
  it("starts a new retained value after its branch is omitted", async () => {
    const active = Signal(true)
    const input = Signal(1)

    const Content = () => {
      if (use(active)) {
        const value = useRef(use(input))

        return <p>{value}</p>
      }

      return <p>inactive</p>
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1")).toBeInTheDocument()

    await act(() => input.write(2))

    expect(screen.getByText("1")).toBeInTheDocument()

    await act(() => active.write(false))

    expect(screen.getByText("inactive")).toBeInTheDocument()

    await act(() => active.write(true))

    expect(screen.getByText("2")).toBeInTheDocument()
  })
})

describe("early-return", () => {
  it("retains preceding values and starts skipped values afresh on reactivation", async () => {
    const active = Signal(true)
    const input = Signal(1)

    const Content = () => {
      const current = use(input)
      const retained = useRef(current)

      if (!use(active)) {
        return <p>{retained}:inactive</p>
      }

      const conditional = useRef(current)

      return (
        <p>
          {retained}:{conditional}
        </p>
      )
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1:1")).toBeInTheDocument()

    await act(() => input.write(2))

    expect(screen.getByText("1:1")).toBeInTheDocument()

    await act(() => active.write(false))

    expect(screen.getByText("1:inactive")).toBeInTheDocument()

    await act(() => active.write(true))

    expect(screen.getByText("1:2")).toBeInTheDocument()
  })
})

describe("keyed-loop", () => {
  it("retains direct values by item and initializes removed items afresh on return", async () => {
    const items = Signal([
      { id: "first", value: 1 },
      { id: "second", value: 2 },
    ])

    const Content = () => (
      <p role="status">
        {use(items).map(({ id, value }) =>
          keyed(id, () => (
            <span>
              {id}:{useRef(value)}|
            </span>
          )),
        )}
      </p>
    )

    const { act } = render(<Content />)

    expect(screen.getByRole("status")).toHaveTextContent("first:1|second:2|")

    await act(() =>
      items.write([
        { id: "second", value: 20 },
        { id: "first", value: 10 },
      ]),
    )

    expect(screen.getByRole("status")).toHaveTextContent("second:2|first:1|")

    await act(() => items.write([{ id: "second", value: 20 }]))

    expect(screen.getByRole("status")).toHaveTextContent("second:2|")

    await act(() =>
      items.write([
        { id: "second", value: 20 },
        { id: "first", value: 30 },
      ]),
    )

    expect(screen.getByRole("status")).toHaveTextContent("second:2|first:30|")
  })

  it("ends only the conditional value's lifetime inside a retained item", async () => {
    const first = { id: "first", active: Signal(true), value: Signal(1) }
    const second = { id: "second", active: Signal(true), value: Signal(2) }
    const items = [first, second]

    const Content = () => (
      <p role="status">
        {items.map(({ id, active, value }) =>
          keyed(id, () => {
            if (use(active)) {
              return (
                <span>
                  {id}:{useRef(use(value))}|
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

    await act(() => first.active.write(false))

    expect(screen.getByRole("status")).toHaveTextContent("first:inactive|second:2|")

    await act(() => {
      first.value.write(10)
      second.value.write(20)
    })

    expect(screen.getByRole("status")).toHaveTextContent("first:inactive|second:2|")

    await act(() => first.active.write(true))

    expect(screen.getByRole("status")).toHaveTextContent("first:10|second:2|")
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("rejects registration inside the reader", () => {
    const App = () =>
      use(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a reader.
        return useRef("blocked")
      })

    expect(() => render(<App />)).toThrow(USE_REF_IN_READER_ERROR)
  })
})

describe("readable-read", () => {
  it("rejects registration without a rendering component owner", () => {
    const title = {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: Exercise a forbidden hook call in the readable protocol.
      read() {
        useRef({ value: "retained" })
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
  })

  it("rejects registration inside a signal read during component rendering", () => {
    const log: Array<unknown> = []

    const App = () => (
      <p>
        {use({
          // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: Exercise a forbidden hook call in the readable protocol.
          read() {
            log.push("read")
            const saved = useRef({ value: "retained" })
            log.push(saved)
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
    const App = () => {
      useRef(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
        useRef({ value: "retained" })
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(USE_REF_IN_REF_INITIALIZER_ERROR)
  })
})

describe("lazy-loader", () => {
  it("rejects registration without a rendering component owner", () => {
    const Content = lazy(() => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
      useRef({ value: "retained" })
      return Promise.resolve({ default: () => null })
    })

    expect(() => render(<Content />)).toThrow(USE_REF_OUTSIDE_RENDER_ERROR)
  })
})

describe("error-fallback-callback", () => {
  it("retains the first value when the parent supplies a new fallback callback", async () => {
    const source = Signal("first")

    const Broken = () => {
      throw new Error("Failed.")
    }
    const content = <Broken />

    const App = () => {
      const current = use(source)

      return (
        <ErrorBoundary
          fallback={() => {
            const retained = useRef(current)

            return (
              <p>
                {retained}:{current}
              </p>
            )
          }}
        >
          {content}
        </ErrorBoundary>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("first:first")).toBeInTheDocument()

    await act(() => source.write("second"))

    expect(screen.getByText("first:second")).toBeInTheDocument()
  })
})

describe("use-memo-factory", () => {
  it("rejects nested registration", () => {
    const App = () => {
      useMemo(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a memo factory.
        return useRef("value")
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_REF_IN_MEMO_FACTORY_ERROR)
  })
})

describe("memo-comparator", () => {
  it("rejects registration", async () => {
    const Child = memo(
      () => null,
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
      () => useRef(true),
    )

    const { rerender } = render(<Child />)

    await expect(rerender(<Child />)).rejects.toThrow(USE_REF_IN_MEMO_COMPARATOR_ERROR)
  })
})

describe("use-event-callback", () => {
  it("rejects registration in a committed event", () => {
    const App = () => {
      const invoke = useEvent(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a committed event.
        return useRef(0)
      })
      useEffect(() => {
        invoke()
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_REF_IN_EVENT_CALLBACK_ERROR)
  })
})
