import { Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  SuspenseBoundary,
  createContext,
  keyed,
  memo,
  rerender as rerenderRoot,
  use,
  useEffect,
  useEvent,
  useMemo,
  useRef,
} from "@owanturist/signal-dom"
import { useEvent as registerEvent } from "@owanturist/signal-dom/compiler-runtime"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"
import { assert } from "vitest"

import { deferred, render } from "./helpers"
import { Event as UncompiledEvent } from "./fixtures/uncompiled"

const USE_EVENT_IN_READER_ERROR = new Error(
  'Cannot call "useEvent" inside a "use" reader callback.',
)
const USE_EVENT_IN_REF_INITIALIZER_ERROR = new Error(
  'Cannot call "useEvent" inside a "useRef" initializer.',
)
const USE_EVENT_IN_MEMO_FACTORY_ERROR = new Error(
  'Cannot call "useEvent" inside a "useMemo" factory.',
)
const USE_EVENT_IN_EVENT_CALLBACK_ERROR = new Error(
  'Cannot call "useEvent" inside a "useEvent" callback.',
)
const USE_EVENT_IN_EFFECT_LISTENER_ERROR = new Error(
  'Cannot call "useEvent" inside a "useEffect" listener.',
)
const USE_EVENT_IN_EFFECT_CLEANUP_ERROR = new Error(
  'Cannot call "useEvent" inside a "useEffect" cleanup.',
)
const USE_EVENT_IN_DOM_REF_ERROR = new Error('Cannot call "useEvent" inside a DOM "ref" callback.')
const USE_EVENT_IN_EVENT_HANDLER_ERROR = new Error(
  'Cannot call "useEvent" inside a JSX event handler.',
)
const USE_EVENT_OUTSIDE_RENDER_ERROR = new Error('Call "useEvent" only while a component renders.')
const UNCOMPILED_USE_EVENT_ERROR = new Error(
  'The "useEvent" hook requires the signal-dom hooks compiler.',
)
const USE_EVENT_IN_MEMO_COMPARATOR_ERROR = new Error(
  'Cannot call "useEvent" inside a "memo" comparator.',
)

const USE_EVENT_CALLBACK_COUNT_ERROR = new Error(
  'The "useEvent" hook requires exactly one callback.',
)
const USE_EVENT_BEFORE_COMMIT_ERROR = new Error(
  'Cannot call a "useEvent" callback before it commits.',
)
const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["tests/use-event.spec.tsx:530:16","event"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)

describe("component-render", () => {
  it("registers without executing the callback and preserves its signature", () => {
    const result = Promise.resolve(true)
    const callback = vi.fn(() => 1)

    const App = () => {
      const read = useEvent(callback)
      const save = useEvent(function (this: { id: string }, name: string, count: number) {
        return this.id === name && count > 0 ? result : Promise.resolve(false)
      })
      expectTypeOf(read).parameters.toEqualTypeOf<[]>()
      expectTypeOf(read).returns.toEqualTypeOf<number>()
      expectTypeOf(save).toEqualTypeOf<
        (this: { id: string }, name: string, count: number) => Promise<boolean>
      >()
      expect(typeof read).toBe("function")
      expect(typeof save).toBe("function")
      return null
    }

    render(<App />)

    expect(callback).not.toHaveBeenCalled()
  })

  it("preserves every overload in the public and compiled APIs", () => {
    const events: Array<typeof echo> = []

    function echo(value: string): string
    function echo(value: number): number
    function echo(value: string | number): string | number {
      return value
    }

    const App = () => {
      const event = useEvent(echo)
      const compiled = registerEvent("overloaded", echo)
      expectTypeOf(event).toEqualTypeOf<typeof echo>()
      expectTypeOf(compiled).toEqualTypeOf<typeof echo>()
      expectTypeOf(() => {
        // @ts-expect-error Neither overload accepts a boolean.
        event(true)
        // @ts-expect-error Neither overload accepts a boolean.
        compiled(true)
      }).toBeCallableWith()
      events.push(event, compiled)
      return null
    }

    render(<App />)

    expect(events).toHaveLength(2)
    const [event, compiled] = events
    assert.isDefined(event)
    assert.isDefined(compiled)

    expect(event("value")).toBe("value")
    expect(event(42)).toBe(42)
    expect(compiled("value")).toBe("value")
    expect(compiled(42)).toBe(42)
  })
})

describe("errors", () => {
  it("rejects non-functions and invalid dynamic spread arities", () => {
    const invalid = [null] as const
    const missing: [VoidFunction] = [vi.fn()]
    missing.pop()
    const extra: [VoidFunction] = [vi.fn()]
    extra.push(vi.fn())

    const App = () => {
      const register = useEvent
      expectTypeOf(() => {
        // @ts-expect-error The callback must be a function.
        register(null)
        // @ts-expect-error The callback is required.
        register()
        // @ts-expect-error The hook takes one argument.
        register(vi.fn(), [])
      }).toBeCallableWith()

      // @ts-expect-error Verify runtime validation for an invalid callback.
      expect(() => useEvent(...invalid)).toThrow(USE_EVENT_CALLBACK_COUNT_ERROR)
      expect(() => useEvent(...missing)).toThrow(USE_EVENT_CALLBACK_COUNT_ERROR)
      expect(() => useEvent(...extra)).toThrow(USE_EVENT_CALLBACK_COUNT_ERROR)
      return <p>checked</p>
    }

    render(<App />)

    expect(screen.getByText("checked")).toBeInTheDocument()
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("rejects registration through a helper", () => {
    function useRegister() {
      return useEvent(vi.fn())
    }

    const App = () =>
      use(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection when a reader calls a custom hook.
        return useRegister()
      })()

    expect(() => render(<App />)).toThrow(USE_EVENT_IN_READER_ERROR)
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("rejects registration", () => {
    const App = () =>
      useRef(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a ref initializer.
        return useEvent(vi.fn())
      })()

    expect(() => render(<App />)).toThrow(USE_EVENT_IN_REF_INITIALIZER_ERROR)
  })
})

describe("use-memo-factory", () => {
  it("rejects registration", () => {
    const App = () =>
      useMemo(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a memo factory.
        return useEvent(vi.fn())
      }, [])()

    expect(() => render(<App />)).toThrow(USE_EVENT_IN_MEMO_FACTORY_ERROR)
  })
})

describe("use-event-callback", () => {
  it("rejects registration through a helper", () => {
    const log: Array<string> = []

    function useRegister() {
      return useEvent(vi.fn())
    }

    const App = () => {
      const invoke = useEvent(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
        expect(useRegister).toThrow(USE_EVENT_IN_EVENT_CALLBACK_ERROR)
        log.push("checked")
      })
      useEffect(() => {
        invoke()
      }, [])
      return null
    }

    render(<App />)

    expect(log).toStrictEqual(["checked"])
  })
})

describe("effect-callback", () => {
  it("rejects registration", () => {
    const App = () => {
      useEffect(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
        useEvent(vi.fn())
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_EVENT_IN_EFFECT_LISTENER_ERROR)
  })
})

describe("effect-cleanup", () => {
  it("rejects registration", () => {
    const App = () => {
      useEffect(
        () => () => {
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
          useEvent(vi.fn())
        },
        [],
      )
      return null
    }

    const { unmount } = render(<App />)

    expect(unmount).toThrow(USE_EVENT_IN_EFFECT_CLEANUP_ERROR)
  })
})

describe("dom-ref-callback", () => {
  it("rejects registration", () => {
    const App = () => (
      <p
        ref={() => {
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          useEvent(vi.fn())
        }}
      />
    )

    expect(() => render(<App />)).toThrow(USE_EVENT_IN_DOM_REF_ERROR)
  })
})

describe("event-handler", () => {
  it("rejects registration", async () => {
    const checked = vi.fn()
    const user = userEvent.setup()
    const App = () => (
      <button
        type="button"
        onClick={() => {
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          expect(() => useEvent(vi.fn())).toThrow(USE_EVENT_IN_EVENT_HANDLER_ERROR)
          checked()
        }}
      >
        Check
      </button>
    )

    render(<App />)
    await user.click(screen.getByRole("button", { name: "Check" }))

    expect(checked).toHaveBeenCalledOnce()
  })
})

describe("standalone-call", () => {
  it("requires a rendering component", () => {
    expect(() => useEvent(vi.fn())).toThrow(USE_EVENT_OUTSIDE_RENDER_ERROR)
  })
})

describe("render-callback-prop", () => {
  it("registers with the executing child's lifetime and providers", async () => {
    const events: Array<() => string> = []
    const Label = createContext<string>()

    const Child = ({ content }: { content: () => null }) => content()
    const App = ({ visible }: { visible: boolean }) => (
      <Label value="child">
        {visible && (
          <Child
            content={() => {
              events.push(useEvent(() => use(Label)))
              return null
            }}
          />
        )}
      </Label>
    )

    const { rerender } = render(<App visible={true} />)
    const [first] = events
    assert.isDefined(first)
    expect(first()).toBe("child")

    await rerender(<App visible={false} />)
    await rerender(<App visible={true} />)

    expect(events[1]).not.toBe(first)
    expect(events[1]?.()).toBe("child")
  })
})

describe("error-fallback-callback", () => {
  it("registers under the fallback's provider when content fails", () => {
    const Label = createContext<string>()
    let read: () => string
    const call = () => read()
    const Broken = () => {
      throw new Error("broken")
    }

    render(
      <Label value="fallback">
        <ErrorBoundary
          fallback={() => {
            read = useEvent(() => use(Label))
            return <p>Recovered</p>
          }}
        >
          <Label value="content">
            <Broken />
          </Label>
        </ErrorBoundary>
      </Label>,
    )

    expect(screen.getByText("Recovered")).toBeInTheDocument()
    expect(call()).toBe("fallback")
  })
})

describe("without-compiler", () => {
  it("reports the compiler requirement during render", () => {
    expect(() => render(<UncompiledEvent />)).toThrow(UNCOMPILED_USE_EVENT_ERROR)
  })
})

describe("memo-comparator", () => {
  it("rejects registration", async () => {
    const App = memo(
      ({ value }: { value: string }) => <p>{value}</p>,
      () => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
        useEvent(vi.fn())
        return false
      },
    )

    const { rerender } = render(<App value="A" />)

    await expect(rerender(<App value="B" />)).rejects.toThrow(USE_EVENT_IN_MEMO_COMPARATOR_ERROR)
  })
})

describe("if-else", () => {
  it("retires the omitted registration and gives the reactivated branch a fresh lifetime", async () => {
    const events: Array<() => string> = []

    const App = ({ active, value }: { active: boolean; value: string }) => {
      if (active) {
        events.push(useEvent(() => value))
      }
      return null
    }

    const { rerender } = render(<App active={true} value="A" />)
    const [first] = events
    assert.isDefined(first)
    expect(events).toStrictEqual([first])
    expect(first()).toBe("A")

    await rerender(<App active={false} value="B" />)
    expect(events).toStrictEqual([first])
    expect(first()).toBe("A")

    await rerender(<App active={true} value="B" />)
    const [, second] = events
    assert.isDefined(second)
    expect(events).toStrictEqual([first, second])
    expect(second).not.toBe(first)
    expect(second()).toBe("B")

    await rerender(<App active={true} value="C" />)
    expect(events).toStrictEqual([first, second, second])
    expect(second()).toBe("C")
    expect(first()).toBe("A")
  })

  it("ends the skipped lifetime before an attaching ref rerenders the same root", () => {
    const log: Array<string> = []

    const events: Array<() => string> = []

    const Effect = ({ read }: { read: () => string }) => {
      useEffect(() => {
        log.push(`effect:${read()}`)
      }, [read])
      return null
    }

    const App = ({ value, onSkip }: { value: string | null; onSkip?: VoidFunction }) => {
      if (value === null) {
        return (
          <p
            ref={(node) => {
              if (node !== null) {
                const [first] = events
                assert.isDefined(first)
                log.push(`skip:${first()}`)
                onSkip?.()
              }
            }}
          >
            skipped
          </p>
        )
      }

      const read = useEvent(() => value)
      events.push(read)
      return (
        <p
          ref={(node) => {
            if (node !== null) {
              log.push(`ref:${read()}`)
            }
          }}
        >
          {value}
          {value === "B" && <Effect read={read} />}
        </p>
      )
    }

    const { root } = render(<App value="A" />)
    const [first] = events
    assert.isDefined(first)
    expect(events).toStrictEqual([first])
    expect(log).toStrictEqual(["ref:A"])

    rerenderRoot(
      root,
      <App
        value={null}
        onSkip={() => {
          expect(events).toStrictEqual([first])
          rerenderRoot(root, <App value="B" />)
        }}
      />,
    )

    const [, second] = events
    assert.isDefined(second)
    expect(events).toStrictEqual([first, second])
    expect(second).not.toBe(first)
    expect(first()).toBe("A")
    expect(second()).toBe("B")
    expect(log).toStrictEqual(["ref:A", "skip:A", "ref:B", "effect:B"])
    expect(screen.getByText("B")).toBeInTheDocument()
  })
})

describe("early-return", () => {
  it("preserves the registration before the return and renews the skipped registration", async () => {
    const early: Array<() => string> = []
    const late: Array<() => string> = []

    const App = ({ stop, value }: { stop: boolean; value: string }) => {
      early.push(useEvent(() => `early ${value}`))
      if (stop) {
        return null
      }
      late.push(useEvent(() => `late ${value}`))
      return null
    }

    const { rerender } = render(<App stop={false} value="A" />)
    expect(early[0]?.()).toBe("early A")
    expect(late[0]?.()).toBe("late A")

    await rerender(<App stop={true} value="B" />)
    expect(early[1]).toBe(early[0])
    expect(early[0]?.()).toBe("early B")
    expect(late).toHaveLength(1)

    await rerender(<App stop={false} value="C" />)
    expect(early[2]).toBe(early[0])
    expect(late[1]).not.toBe(late[0])
    expect(late[1]?.()).toBe("late C")
    expect(late[0]?.()).toBe("late A")
  })
})

describe("unkeyed-loop", () => {
  it("rejects repeated active calls at the same site", () => {
    const App = () => {
      ;[1, 2].map((value) => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Trigger a duplicate hook registration in an unkeyed loop.
        return useEvent(() => value)
      })
      return null
    }

    expect(() => render(<App />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
  })
})

describe("keyed-loop", () => {
  it("retains events across reorders and gives re-added keys independent lifetimes", async () => {
    const events = new Map<string, () => string>()

    const App = ({ keys, value }: { keys: Array<string>; value: string }) =>
      keys.map((key) =>
        keyed(key, () => {
          events.set(
            key,
            useEvent(() => `${key}:${value}`),
          )
          return <p>{key}</p>
        }),
      )

    const { rerender } = render(<App keys={["a", "b"]} value="1" />)
    const a = events.get("a")
    const b = events.get("b")
    assert.isDefined(a)
    assert.isDefined(b)
    expect(a()).toBe("a:1")
    expect(b()).toBe("b:1")

    await rerender(<App keys={["b", "a"]} value="2" />)
    expect(events.get("a")).toBe(a)
    expect(events.get("b")).toBe(b)
    expect(a()).toBe("a:2")
    expect(b()).toBe("b:2")

    await rerender(<App keys={["b"]} value="3" />)
    expect(a()).toBe("a:2")
    expect(b()).toBe("b:3")

    await rerender(<App keys={["a", "b"]} value="4" />)
    expect(events.get("a")).not.toBe(a)
    expect(events.get("a")?.()).toBe("a:4")
    expect(a()).toBe("a:2")
    expect(events.get("b")).toBe(b)
    expect(b()).toBe("b:4")
  })
})

describe("update", () => {
  it("retains a newly published event when its first attaching ref rerenders the same root", () => {
    const events: Array<() => string> = []

    const App = ({ value, onAttach }: { value?: string; onAttach?: VoidFunction }) => {
      if (value === undefined) {
        return <p>skipped</p>
      }

      events.push(useEvent(() => value))
      return (
        <p
          ref={(node) => {
            if (node !== null) {
              onAttach?.()
            }
          }}
        >
          {value}
        </p>
      )
    }

    const { root } = render(<App />)
    expect(events).toStrictEqual([])

    rerenderRoot(root, <App value="A" onAttach={() => rerenderRoot(root, <App value="B" />)} />)

    const [first, second] = events
    assert.isDefined(first)
    expect(first).toBe(second)
    expect(first()).toBe("B")
    expect(screen.getByText("B")).toBeInTheDocument()
  })

  it("publishes the latest closure after commit and lets a memoized child skip rendering", async () => {
    const renders: Array<() => string> = []
    const saved = vi.fn()
    const value = Signal("A")
    const user = userEvent.setup()

    const Button = memo(({ save }: { save: () => string }) => {
      renders.push(save)
      return (
        <button type="button" onClick={() => saved(save())}>
          Save
        </button>
      )
    })

    const App = () => {
      const current = use(value)
      return <Button save={useEvent(() => current)} />
    }

    const { act } = render(<App />)
    const [first] = renders
    assert.isDefined(first)
    expect(saved).not.toHaveBeenCalled()
    expect(first()).toBe("A")

    await act(() => {
      value.write("B")
      expect(first()).toBe("A")
    })

    expect(renders).toStrictEqual([first])
    expect(first()).toBe("B")
    expect(saved).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Save" }))
    expect(saved).toHaveBeenCalledExactlyOnceWith("B")
  })
})

describe("cancellation", () => {
  it("leaves an abandoned initial registration inert after a successful retry", async () => {
    const events: Array<() => string> = []
    const pending = deferred<string>()
    const read = vi.fn(() => "ready")

    const App = () => {
      events.push(useEvent(read))
      return <p>{use(pending.promise)}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <App />
      </SuspenseBoundary>,
    )
    const [first] = events
    assert.isDefined(first)
    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(first).toThrow(USE_EVENT_BEFORE_COMMIT_ERROR)

    await act(() => {
      pending.resolve("ready")
      return pending.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(events.at(-1)).not.toBe(first)
    expect(first).toThrow(USE_EVENT_BEFORE_COMMIT_ERROR)
    expect(read).not.toHaveBeenCalled()
    expect(events.at(-1)?.()).toBe("ready")
  })

  it.each([true, false])(
    "keeps the committed event while an update suspends, registration active: %s",
    async (active) => {
      const events: Array<() => string> = []
      const pending = deferred<string>()

      const Content = ({ value }: { value: string }) => {
        if (value === "A" || active) {
          events.push(useEvent(() => value))
        }
        return <p>{value === "B" ? use(pending.promise) : value}</p>
      }

      const App = ({ value }: { value: string }) => (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content value={value} />
        </SuspenseBoundary>
      )

      const { act, rerender } = render(<App value="A" />)
      const [original] = events
      assert.isDefined(original)
      expect(original()).toBe("A")

      await rerender(<App value="B" />)
      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(original()).toBe("A")

      await act(() => {
        pending.resolve("B")
        return pending.promise
      })

      expect(screen.getByText("B")).toBeInTheDocument()
      expect(original()).toBe(active ? "B" : "A")

      await rerender(<App value="A" />)
      expect(events.at(-1) === original).toBe(active)
      expect(events.at(-1)?.()).toBe("A")
    },
  )

  it("discards a staged callback if DOM application fails", async () => {
    const events: Array<() => string> = []

    const Content = ({ value }: { value: string }) => {
      events.push(useEvent(() => value))
      return <p>{value}</p>
    }

    const App = ({ value }: { value: string }) => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content value={value} />
        <button
          type="button"
          // @ts-expect-error An invalid listener deliberately triggers a DOM commit failure.
          onClick={value === "B" ? "invalid" : undefined}
        >
          action
        </button>
      </ErrorBoundary>
    )

    const { rerender } = render(<App value="A" />)
    const [first] = events
    assert.isDefined(first)
    expect(first()).toBe("A")

    await rerender(<App value="B" />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(events[1]).toBe(first)
    expect(first()).toBe("A")
  })
})

describe("unmount", () => {
  it("leaves each saved function callable with its own last body and providers", () => {
    const events: Array<() => string> = []
    const body = vi.fn()
    const Label = createContext<string>()

    const Content = ({ name }: { name: string }) => {
      events.push(
        useEvent(() => {
          body()
          return `${name}:${use(Label)}`
        }),
      )
      return null
    }

    const first = render(
      <Label value="one">
        <Content name="A" />
      </Label>,
    )
    first.unmount()
    expect(body).not.toHaveBeenCalled()
    expect(events[0]?.()).toBe("A:one")

    const second = render(
      <Label value="two">
        <Content name="B" />
      </Label>,
    )
    second.unmount()
    expect(events[1]).not.toBe(events[0])
    expect(events[1]?.()).toBe("B:two")
    expect(events[0]?.()).toBe("A:one")
  })
})
