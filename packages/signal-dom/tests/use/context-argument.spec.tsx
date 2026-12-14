import { type ReadableSignal, Signal, untracked } from "@owanturist/signal"
import {
  type Context,
  ErrorBoundary,
  type Node,
  Portal,
  SuspenseBoundary,
  createContext,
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
import { screen, within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import {
  MISSING_USE_MONITOR_ERROR,
  USE_IN_LAZY_LOADER_ERROR,
  USE_IN_MEMO_COMPARATOR_ERROR,
  USE_IN_SIGNAL_READ_ERROR,
} from "../fixtures/errors"
import { readContext } from "../fixtures/uncompiled"
import { deferred, render, text } from "../helpers"

const MISSING_CONTEXT_PROVIDER_ERROR = new Error("A required context has no matching provider.")
const MISSING_THEME_PROVIDER_ERROR = new Error('Required context "Theme" has no matching provider.')
const MISSING_VALUE_PROVIDER_ERROR = new Error('Required context "Value" has no matching provider.')
const MISSING_NAMED_CONTEXT_PROVIDER_ERROR = new Error(
  'Required context "Missing" has no matching provider.',
)

describe("portal-content", () => {
  it("uses the fallback when only the destination root provides the context", () => {
    const Value = createContext("fallback")

    const Content = () => <output aria-label="Value">{use(Value)}</output>

    render(
      <Value value="destination">
        <section aria-label="Overlay" />
      </Value>,
    )
    const target = screen.getByRole("region", { name: "Overlay" })

    render(
      <Portal target={target}>
        <Content />
      </Portal>,
    )

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("fallback")
  })

  it("reads the source provider even when the destination has its own provider", async () => {
    const Value = createContext<string>()

    const Content = () => <output aria-label="Value">{use(Value)}</output>

    render(
      <Value value="destination">
        <section aria-label="Overlay" />
      </Value>,
    )
    const target = screen.getByRole("region", { name: "Overlay" })

    const Overlay = () => (
      <Portal target={target}>
        <Content />
      </Portal>
    )

    const { rerender } = render(
      <Value value="first">
        <Overlay />
      </Value>,
    )

    const output = screen.getByRole("status", { name: "Value" })
    expect(output).toHaveTextContent("first")
    await rerender(
      <Value value="second">
        <Overlay />
      </Value>,
    )

    expect(output).toHaveTextContent("second")
  })
})

describe("component-render", () => {
  it("accepts an explicit undefined fallback and a required provider supplying undefined", () => {
    const log: Array<unknown> = []

    const Optional = createContext<string>(undefined)
    const Required = createContext<string | undefined>()

    const Content = () => {
      log.push(use(Optional), use(Required))
      return null
    }

    render(
      <Required value={undefined}>
        <Content />
      </Required>,
    )

    expect(log).toStrictEqual([undefined, undefined])
  })

  it("reads the nearest provider and distinguishes absence from provided undefined", () => {
    const Value = createContext<string | undefined>("fallback")

    const Content = ({ label }: { label: string }) => (
      <output aria-label={label}>{use(Value) ?? "provided-undefined"}</output>
    )

    render(
      <>
        <Content label="Outside" />
        <Value value="outer">
          <Content label="Outer" />
          <Value value={undefined}>
            <Content label="Inner" />
          </Value>
          <Content label="Sibling" />
        </Value>
      </>,
    )

    expect(screen.getByLabelText("Outside")).toHaveTextContent("fallback")
    expect(screen.getByLabelText("Outer")).toHaveTextContent("outer")
    expect(screen.getByLabelText("Inner")).toHaveTextContent("provided-undefined")
    expect(screen.getByLabelText("Sibling")).toHaveTextContent("outer")
  })

  it("does not read a provider returned by the consuming component itself", () => {
    const Value = createContext("fallback")

    const App = () => (
      <Value value="inner">
        <p>{use(Value)}</p>
      </Value>
    )

    render(<App />)

    expect(screen.getByText("fallback")).toBeInTheDocument()
  })

  it("rejects an absent required provider even when its value type includes undefined", () => {
    const Required = createContext<string | undefined>()
    Required.displayName = undefined

    const Content = () => use(Required)

    expect(() => mount(<Content />)).toThrow(MISSING_CONTEXT_PROVIDER_ERROR)
  })

  it("uses the explicit display name for the missing required context", () => {
    const Value = createContext<string>()
    Value.displayName = "Theme"

    const Content = () => use(Value)

    expect(() => mount(<Content />)).toThrow(MISSING_THEME_PROVIDER_ERROR)
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("cannot read a provider returned by the component executing the reader", () => {
    const log: Array<string> = []

    const Value = createContext<string>()

    const App = () => (
      <Value value="value">
        {use(() => {
          log.push("reader")
          return use(Value)
        })}
      </Value>
    )

    expect(() => render(<App />)).toThrow(MISSING_VALUE_PROVIDER_ERROR)
    expect(log).toStrictEqual(["reader"])
  })

  it("restores provider reads after a caught missing-provider failure in a nested reader", () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const Missing = createContext<string>()

    const Content = () => {
      log.push(use(() => use(Value)))
      expect(() => use(() => use(Missing))).toThrow(MISSING_NAMED_CONTEXT_PROVIDER_ERROR)

      return <p>{use(Value)}</p>
    }

    render(
      <Value value="provided">
        <Content />
      </Value>,
    )

    expect(screen.getByText("provided")).toBeInTheDocument()
    expect(log).toStrictEqual(["provided"])
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("retains the initial value without subscribing initialization-only reads", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const tick = Signal(0)

    const Content = () => {
      use(tick)
      const initial = useRef(() => use(Value))
      log.push(initial)
      return <p>{initial}</p>
    }

    const App = () => (
      <Value value={use(value)}>
        <Content />
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    await act(() => value.write("second"))

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    await act(() => tick.write(1))

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "first"])
  })

  it("resolves returned readers at the executing child rather than their initializer", () => {
    const Value = createContext<string>()

    const Child = ({ read }: { read: () => string }) => <p>{read()}</p>

    const App = () => {
      const read = useRef(() => () => use(Value))
      return (
        <Value value="child">
          <Child read={read} />
        </Value>
      )
    }

    render(
      <Value value="parent">
        <App />
      </Value>,
    )

    expect(screen.getByText("child")).toBeInTheDocument()
  })
})

describe("effect-callback", () => {
  it("subscribes the effect without subscribing its component", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")

    const Content = () => {
      log.push("render")
      useEffect(() => {
        log.push(use(Value))
      }, [])
      return null
    }

    const App = () => (
      <Value value={use(value)}>
        <Content />
      </Value>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["render", "first"])

    await act(() => value.write("second"))

    expect(log).toStrictEqual(["render", "first", "second"])
  })
})

describe("effect-cleanup", () => {
  it("reads current provider values without subscribing on rerun and unmount", async ({
    monitor,
  }) => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const tick = Signal(0)

    const Content = () => {
      log.push("render")
      useEffect(() => {
        log.push(`start:${use(tick)}`)
        return () => {
          expect(use((current) => current)).toBe(monitor)
          log.push(use(Value))
        }
      }, [])
      return null
    }

    const App = () => (
      <Value value={use(value)}>
        <Content />
      </Value>
    )

    const { act, unmount } = render(<App />)

    expect(log).toStrictEqual(["render", "start:0"])

    await act(() => value.write("second"))

    expect(log).toStrictEqual(["render", "start:0"])

    await act(() => tick.write(1))

    expect(log).toStrictEqual(["render", "start:0", "second", "start:1"])

    await act(() => value.write("third"))

    expect(log).toStrictEqual(["render", "start:0", "second", "start:1"])

    unmount()

    expect(log).toStrictEqual(["render", "start:0", "second", "start:1", "third"])
  })
})

describe("dom-ref-callback", () => {
  it("reads context from a provider's direct native child", () => {
    const log: Array<string> = []

    const Value = createContext<string>()

    render(
      <Value value="value">
        <button
          type="button"
          ref={() => {
            log.push(use(Value))
          }}
        />
      </Value>,
    )

    expect(log).toStrictEqual(["value"])
  })

  it("reads on attach and detach without subscribing the component", async ({ monitor }) => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const visible = Signal(true)

    const ref = (element: HTMLParagraphElement | null) => {
      expect(use((current) => current)).toBe(monitor)
      log.push(element === null ? `detach:${use(Value)}` : `attach:${use(Value)}`)
    }

    const Content = () => {
      log.push("render")

      if (!use(visible)) {
        return null
      }

      return <p ref={ref}>content</p>
    }

    const App = () => (
      <Value value={use(value)}>
        <Content />
      </Value>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["render", "attach:first"])

    await act(() => value.write("second"))

    expect(log).toStrictEqual(["render", "attach:first"])

    await act(() => visible.write(false))

    expect(log).toStrictEqual(["render", "attach:first", "render", "detach:second"])

    await act(() => value.write("third"))

    expect(log).toStrictEqual(["render", "attach:first", "render", "detach:second"])
  })

  it("reads the element's provider on attach and detach, independently of a mounting effect", () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    let dispose: VoidFunction
    const unmount = () => dispose()

    const App = () => {
      useEffect(() => {
        const root = mount(
          <Value value="nested">
            <button
              type="button"
              ref={() => {
                log.push(use(Value))
              }}
            />
          </Value>,
          document.createElement("main"),
        )
        dispose = root.unmount
        log.push(use(Value))
        return root.unmount
      }, [])
      return null
    }

    render(
      <Value value="outer">
        <App />
      </Value>,
    )

    expect(log).toStrictEqual(["nested", "outer"])

    unmount()

    expect(log).toStrictEqual(["nested", "outer", "nested"])
  })
})

describe("event-handler", () => {
  it("reads the source provider in a portaled element's listener", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const user = userEvent.setup()
    const { container: target } = render(null)

    render(
      <Value value="source">
        <Portal target={target}>
          <button type="button" onClick={() => log.push(use(Value))}>
            Read
          </button>
        </Portal>
      </Value>,
    )

    expect(log).toStrictEqual([])
    await user.click(screen.getByRole("button", { name: "Read" }))

    expect(log).toStrictEqual(["source"])
  })

  it("reads context from a provider's direct native child on click", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const user = userEvent.setup()

    render(
      <Value value="value">
        <button
          type="button"
          onClick={() => {
            log.push(use(Value))
          }}
        >
          Read context
        </button>
      </Value>,
    )

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "Read context" }))

    expect(log).toStrictEqual(["value"])
  })

  it("reads its owning provider without subscribing and restores an interrupted effect's provider", async ({
    monitor,
  }) => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const button = Signal<HTMLButtonElement | null>(null)
    const user = userEvent.setup()

    const Dispatch = () => {
      useEffect(() => {
        // Application code deliberately dispatches synchronously through the native ref.
        untracked(button)!.click()
        log.push(`effect:${use(Value)}`)
      }, [])
      return null
    }

    const Content = () => {
      log.push("render")
      return (
        <button
          type="button"
          ref={button}
          onClick={() => {
            expect(use((current) => current)).toBe(monitor)
            log.push(`click:${use(Value)}`)
          }}
        >
          read
        </button>
      )
    }

    const App = () => (
      <>
        <Value value={use(value)}>
          <Content />
        </Value>
        <Value value="effect">
          <Dispatch />
        </Value>
      </>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["render", "click:first", "effect:effect"])

    await act(() => value.write("second"))

    expect(log).toStrictEqual(["render", "click:first", "effect:effect"])

    await user.click(screen.getByRole("button", { name: "read" }))

    expect(log).toStrictEqual(["render", "click:first", "effect:effect", "click:second"])
  })
})

describe("timer-callback", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("rejects a plain timer read scheduled inside an event", () => {
    const checked = vi.fn()
    const Label = createContext<string>()

    const App = () => {
      const schedule = useEvent(() => {
        setTimeout(() => {
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Verify that the deferred read fails without a monitor.
          expect(() => use(Label)).toThrow(MISSING_USE_MONITOR_ERROR)
          checked()
        }, 0)
      })
      useEffect(() => {
        schedule()
      }, [])
      return null
    }

    render(
      <Label value="present">
        <App />
      </Label>,
    )
    vi.runAllTimers()

    expect(checked).toHaveBeenCalledOnce()
  })

  it("does not capture provider access in a timer created during render", () => {
    const log: Array<string> = []

    const Value = createContext("fallback")

    const Content = () => {
      setTimeout(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Verify that the deferred read fails without a monitor.
        expect(() => use(Value)).toThrow(MISSING_USE_MONITOR_ERROR)
        log.push("rejected")
      }, 0)
      return null
    }

    render(
      <Value value="provided">
        <Content />
      </Value>,
    )

    expect(log).toStrictEqual([])

    vi.runAllTimers()

    expect(log).toStrictEqual(["rejected"])
  })
})

describe("promise-continuation", () => {
  it("rejects a direct read after awaiting inside an event", async () => {
    const Label = createContext<string>()
    let continuation: Promise<unknown> = Promise.resolve()

    const App = () => {
      const read = useEvent(async () => {
        await Promise.resolve()
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Verify that the deferred read fails without a monitor.
        return use(Label)
      })
      useEffect(() => {
        continuation = read()
      }, [])
      return null
    }

    render(
      <Label value="present">
        <App />
      </Label>,
    )

    await expect(continuation).rejects.toThrow(MISSING_USE_MONITOR_ERROR)
  })

  it("rejects reads after an event handler awaits", async () => {
    const log: Array<string> = []

    const Value = createContext("fallback")
    const user = userEvent.setup()
    const finished = deferred<void>()

    render(
      <Value value="provided">
        <button
          type="button"
          onClick={async () => {
            log.push(use(Value))
            await Promise.resolve()
            // biome-ignore lint/plugin/@owanturist/signal-dom/no-use-in-deferred-callback: Verify that the deferred read fails without a monitor.
            expect(() => use(Value)).toThrow(MISSING_USE_MONITOR_ERROR)
            log.push("rejected")
            finished.resolve()
          }}
        >
          read
        </button>
      </Value>,
    )

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "read" }))
    await finished.promise

    expect(log).toStrictEqual(["provided", "rejected"])
  })
})

describe("standalone-call", () => {
  it("rejects required and optional contexts without a runtime monitor", () => {
    const Required = createContext<string>()
    const Optional = createContext("fallback")

    expect(() => use(Required)).toThrow(MISSING_USE_MONITOR_ERROR)
    expect(() => use(Optional)).toThrow(MISSING_USE_MONITOR_ERROR)
  })
})

describe("keyed-callback", () => {
  it("preserves the provider while changing hook identity scopes", () => {
    const Value = createContext("fallback")

    const Content = () => <p>{keyed("read", () => use(Value))}</p>

    render(
      <Value value="provided">
        <Content />
      </Value>,
    )

    expect(screen.getByText("provided")).toBeInTheDocument()
  })
})

describe("readable-read", () => {
  it("rejects ambient context access inside a custom signal read method", () => {
    const Value = createContext("fallback")
    const source: ReadableSignal<string> = { read: () => use(Value) }

    const Content = () => <p>{use(source)}</p>

    expect(() =>
      mount(
        <Value value="provided">
          <Content />
        </Value>,
      ),
    ).toThrow(USE_IN_SIGNAL_READ_ERROR)
  })
})

describe("lazy-loader", () => {
  it("does not lend a loader the consuming component's providers", () => {
    const Value = createContext("fallback")
    const Content = lazy(() => {
      use(Value)
      return Promise.resolve({ default: () => null })
    })

    expect(() =>
      mount(
        <Value value="provided">
          <Content />
        </Value>,
      ),
    ).toThrow(USE_IN_LAZY_LOADER_ERROR)
  })
})

describe("render-callback-prop", () => {
  it("subscribes the child that executes the callback under its provider", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")

    const Child = ({ read }: { read: () => string }) => {
      log.push("child")
      return <p>{read()}</p>
    }

    const Forward = ({ read }: { read: () => string }) => <Child read={read} />

    const Provider = ({ read }: { read: () => string }) => (
      <Value value={use(value)}>
        <Forward read={read} />
      </Value>
    )

    const App = () => {
      log.push("parent")
      return <Provider read={() => use(Value)} />
    }

    const { act } = render(
      <Value value="parent">
        <App />
      </Value>,
    )

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "child"])

    await act(() => value.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "child", "child"])
  })
})

describe("error-fallback-callback", () => {
  it("reads the current enclosing provider while the fallback is visible", async () => {
    const Value = createContext<string>()
    const source = Signal("first")

    const Broken = () => {
      throw new Error("Failed.")
    }

    const boundary = (
      <ErrorBoundary fallback={() => <p>{use(Value)}</p>}>
        <Broken />
      </ErrorBoundary>
    )
    const App = () => <Value value={use(source)}>{boundary}</Value>

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()

    await act(() => source.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
  })
})

describe("without-compiler", () => {
  it("reads context through an untransformed component without hook identities", () => {
    const Value = createContext("fallback")
    const Content = () => readContext(Value)

    const root = mount(
      <Value value="provided">
        <Content />
      </Value>,
    )

    expect(text(root)).toBe("provided")

    root.unmount()
  })
})

describe("public-types", () => {
  it("rejects explicit return types narrower than the context value", () => {
    const Required = createContext<unknown>()
    const Optional = createContext<unknown>(123)

    const Content = () => {
      use<string>(
        // @ts-expect-error required context values cannot be narrowed by the caller
        Required,
      )
      use<string>(
        // @ts-expect-error optional context values cannot be narrowed by the caller
        Optional,
      )
      return null
    }

    expectTypeOf(<Content />).toExtend<Node>()
  })

  it("returns exact required, optional, signal, and promise value types", () => {
    const Required = createContext<string>()
    const Optional = createContext<string>(undefined)
    const source = Signal(1)
    const SignalValue = createContext(source)
    const PromiseValue = createContext(Promise.resolve("ready"))

    const Content = () => {
      expectTypeOf(use(Required)).toEqualTypeOf<string>()
      expectTypeOf(use(Optional)).toEqualTypeOf<string | undefined>()
      expectTypeOf(use(SignalValue)).toEqualTypeOf<typeof source>()
      expectTypeOf(use(PromiseValue)).toEqualTypeOf<Promise<string>>()
      return null
    }

    expectTypeOf(Required).toExtend<Context<string>>()
    expectTypeOf(<Content />).toExtend<Node>()
  })
})

describe("if-else", () => {
  it("reads only the selected context and switches to its latest value", async () => {
    const First = createContext("first")
    const Second = createContext("second")
    const selected = Signal(true)
    const first = Signal("one")
    const second = Signal("two")

    const Content = () => <p>{use(selected) ? use(First) : use(Second)}</p>

    const App = () => (
      <First value={use(first)}>
        <Second value={use(second)}>
          <Content />
        </Second>
      </First>
    )

    const { act } = render(<App />)

    expect(screen.getByText("one")).toBeInTheDocument()

    await act(() => {
      selected.write(false)
      second.write("updated")
    })

    expect(screen.getByText("updated")).toBeInTheDocument()

    await act(() => first.write("stale"))

    expect(screen.getByText("updated")).toBeInTheDocument()
  })
})

describe("early-return", () => {
  it("skips the context read on an early return and reads the latest value when reached again", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const active = Signal(true)

    const Content = () => {
      log.push("content")

      if (!use(active)) {
        return <p>inactive</p>
      }

      return <p>{use(Value)}</p>
    }

    const App = () => {
      log.push("app")

      return (
        <Value value={use(value)}>
          <Content />
        </Value>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["app", "content"])

    await act(() => active.write(false))

    expect(screen.getByText("inactive")).toBeInTheDocument()
    expect(log).toStrictEqual(["app", "content", "content"])

    await act(() => value.write("second"))

    expect(screen.getByText("inactive")).toBeInTheDocument()
    expect(log).toStrictEqual(["app", "content", "content", "app"])

    await act(() => active.write(true))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["app", "content", "content", "app", "content"])
  })

  it("drops skipped effect subscriptions and reads the latest value on reactivation", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const active = Signal(true)

    const Content = () => {
      useEffect(() => {
        if (!use(active)) {
          log.push("skipped")
          return
        }
        log.push(use(Value))
      }, [])
      return null
    }

    const App = () => (
      <Value value={use(value)}>
        <Content />
      </Value>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["first"])

    await act(() => active.write(false))

    expect(log).toStrictEqual(["first", "skipped"])

    await act(() => value.write("second"))

    expect(log).toStrictEqual(["first", "skipped"])

    await act(() => active.write(true))

    expect(log).toStrictEqual(["first", "skipped", "second"])
  })
})

describe("unkeyed-loop", () => {
  it("reads the current list of contexts during render", async () => {
    const First = createContext<string>()
    const Second = createContext<string>()
    const contexts = Signal([First, Second])
    const first = Signal("one")

    const Content = () => (
      <p>
        {use(contexts)
          .map((context) => use(context))
          .join(",")}
      </p>
    )

    const App = () => (
      <First value={use(first)}>
        <Second value="two">
          <Content />
        </Second>
      </First>
    )

    const { act } = render(<App />)

    expect(screen.getByText("one,two")).toBeInTheDocument()

    await act(() => contexts.write([Second]))

    expect(screen.getByText("two")).toBeInTheDocument()

    await act(() => first.write("updated"))

    expect(screen.getByText("two")).toBeInTheDocument()

    await act(() => contexts.write([Second, First]))

    expect(screen.getByText("two,updated")).toBeInTheDocument()
  })

  it("replaces effect context dependencies as loop membership changes", async () => {
    const log: Array<string> = []

    const First = createContext("first")
    const Second = createContext("second")
    const contexts = Signal<ReadonlyArray<Context<string>>>([First, Second])
    const first = Signal("one")
    const second = Signal("two")

    const Content = () => {
      useEffect(() => {
        log.push(
          use(contexts)
            .map((context) => use(context))
            .join(","),
        )
      }, [])
      return null
    }

    const App = () => (
      <First value={use(first)}>
        <Second value={use(second)}>
          <Content />
        </Second>
      </First>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["one,two"])

    await act(() => contexts.write([Second]))

    expect(log).toStrictEqual(["one,two", "two"])

    await act(() => first.write("stale"))

    expect(log).toStrictEqual(["one,two", "two"])

    await act(() => second.write("updated"))

    expect(log).toStrictEqual(["one,two", "two", "updated"])
  })
})

describe("keyed-loop", () => {
  it("reads each executing keyed child's own provider", async () => {
    const Value = createContext<string>()
    const values = Signal(["first", "second"])

    const Content = () => <p>{keyed("read", () => use(Value))}</p>

    const App = () =>
      use(values).map((value) =>
        keyed(value, () => (
          <Value value={value}>
            <Content />
          </Value>
        )),
      )

    const { act } = render(<App />)

    expect(screen.getAllByRole("paragraph")).toHaveLength(2)
    expect(screen.getByText("first")).toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()

    await act(() => values.write(["second"]))

    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()
  })

  it("reads each keyed child's provider through keyed in its effect listener", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const values = Signal(["first", "second"])
    const tick = Signal(0)

    const Content = () => {
      useEffect(() => {
        const value = keyed("read", () => use(Value))

        log.push(`${value}:${use(tick)}`)
      }, [])

      return null
    }

    const App = () =>
      use(values).map((value) =>
        keyed(value, () => (
          <Value value={value}>
            <Content />
          </Value>
        )),
      )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["first:0", "second:0"])

    await act(() => values.write(["second", "first"]))

    expect(log).toStrictEqual(["first:0", "second:0"])

    await act(() => values.write(["second"]))

    expect(log).toStrictEqual(["first:0", "second:0"])

    await act(() => tick.write(1))

    expect(log).toStrictEqual(["first:0", "second:0", "second:1"])
  })
})

describe("synchronous-writes", () => {
  it("satisfies pending context and direct signal updates in one committed render", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const local = Signal(0)

    const Content = () => {
      log.push(`${use(Value)}:${use(local)}`)
      return (
        <p>
          {use(Value)}:{use(local)}
        </p>
      )
    }

    const App = () => (
      <Value value={use(value)}>
        <Content />
      </Value>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["first:0"])
    expect(screen.getByText("first:0")).toBeInTheDocument()

    await act(() => {
      local.write(1)
      value.write("second")
    })

    expect(log).toStrictEqual(["first:0", "second:1"])
    expect(screen.getByText("second:1")).toBeInTheDocument()
  })
})

describe("dependency-change", () => {
  it("returns a signal without subscribing to its value until it is separately consumed", async () => {
    const log: Array<string> = []

    const source = Signal("first")
    const Value = createContext(source)

    const Content = () => {
      const provided = use(Value)
      log.push("render")
      return <p>{provided}</p>
    }

    const { act } = render(
      <Value value={source}>
        <Content />
      </Value>,
    )

    expect(log).toStrictEqual(["render"])
    expect(screen.getByText("first")).toBeInTheDocument()

    await act(() => source.write("second"))

    expect(log).toStrictEqual(["render"])
    expect(screen.getByText("second")).toBeInTheDocument()
  })
})

describe("unmount", () => {
  it("cancels context work when a queued provider update loses its consumer", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")
    const active = Signal(true)

    const Content = () => {
      log.push(use(Value))
      useEffect(() => {
        log.push(`effect:${use(Value)}`)
      }, [])
      return null
    }

    const App = () => <Value value={use(value)}>{use(active) && <Content />}</Value>

    const { act, unmount } = render(<App />)

    expect(log).toStrictEqual(["first", "effect:first"])

    await act(() => {
      value.write("second")
      active.write(false)
    })

    expect(log).toStrictEqual(["first", "effect:first"])

    unmount()
    value.write("third")

    expect(log).toStrictEqual(["first", "effect:first"])
  })
})

describe("independent-roots", () => {
  it("settles separate providers of one context independently", async () => {
    const Value = createContext<string>()
    const value = Signal("first")

    const Content = () => <p>{use(Value)}</p>

    const App = ({ prefix }: { prefix: string }) => (
      <Value value={`${prefix}:${use(value)}`}>
        <Content />
      </Value>
    )

    const first = render(<App prefix="one" />)
    const second = render(<App prefix="two" />)

    expect(within(first.container).getByRole("paragraph")).toHaveTextContent("one:first")
    expect(within(second.container).getByRole("paragraph")).toHaveTextContent("two:first")

    const firstUpdate = first.act(() => value.write("second"))

    expect(within(first.container).getByRole("paragraph")).toHaveTextContent("one:second")
    expect(within(second.container).getByRole("paragraph")).toHaveTextContent("two:first")

    await Promise.all([firstUpdate, second.act()])

    expect(within(second.container).getByRole("paragraph")).toHaveTextContent("two:second")

    first.unmount()
    await second.act(() => value.write("third"))

    expect(first.container).toBeEmptyDOMElement()
    expect(within(second.container).getByRole("paragraph")).toHaveTextContent("two:third")
  })

  it("does not inherit an outer provider when an effect mounts a headless root", () => {
    const log: Array<string> = []

    const Value = createContext("fallback")

    const Nested = () => use(Value)

    const App = () => {
      useEffect(() => {
        const root = mount(<Nested />)
        log.push(text(root))
        log.push(use(Value))
        return root.unmount
      }, [])
      return null
    }

    render(
      <Value value="outer">
        <App />
      </Value>,
    )

    expect(log).toStrictEqual(["fallback", "outer"])
  })
})

describe("use-memo-factory", () => {
  it("recomputes only when the provider value changes", async () => {
    const log: Array<string> = []

    const source = Signal("first")
    const tick = Signal(0)
    const Value = createContext("default")

    const Content = () => {
      const value = useMemo(() => {
        const provided = use(Value)
        log.push(provided)
        return provided
      }, [])
      return <p>{value}</p>
    }
    const App = () => {
      use(tick)
      return (
        <Value value={use(source)}>
          <Content />
        </Value>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    await act(() => tick.write(1))
    expect(log).toStrictEqual(["first"])

    await act(() => source.write("second"))
    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second"])
  })

  it("tracks the same provider independently in two memo factories and the component body", async () => {
    const source = Signal(1)
    const Value = createContext(0)

    const Content = () => {
      const doubled = useMemo(() => use(Value) * 2, [])
      const tripled = useMemo(() => use(Value) * 3, [])
      return (
        <p>
          {use(Value)}:{doubled}:{tripled}
        </p>
      )
    }
    const App = () => (
      <Value value={use(source)}>
        <Content />
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.getByText("1:2:3")).toBeInTheDocument()

    await act(() => source.write(2))
    expect(screen.getByText("2:4:6")).toBeInTheDocument()
  })

  it("retries a failed memo when its provider value changes", async () => {
    const source = Signal("failed")
    const Value = createContext("default")

    const Content = () => {
      const value = useMemo(() => {
        const provided = use(Value)
        if (provided === "failed") {
          throw new Error(provided)
        }
        return provided
      }, [])
      return <p>{value}</p>
    }
    const App = () => (
      <Value value={use(source)}>
        <ErrorBoundary fallback="failed">
          <Content />
        </ErrorBoundary>
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()

    await act(() => source.write("ready"))
    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it("recomputes once when a suspended attempt sees a new provider value", async () => {
    const log: Array<string> = []

    const source = Signal("first")
    const suspend = Signal(false)
    const pending = deferred<never>()
    const Value = createContext("default")

    const Content = () => {
      const value = useMemo(() => {
        const provided = use(Value)
        log.push(provided)
        return provided
      }, [])
      if (use(suspend)) {
        use(pending.promise)
      }
      return <p>{value}</p>
    }
    const App = () => (
      <Value value={use(source)}>
        <SuspenseBoundary fallback="loading">
          <Content />
        </SuspenseBoundary>
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    await act(() => suspend.write(true))
    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first"])

    await act(() => source.write("second"))
    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second"])
  })
})

describe("memo-comparator", () => {
  it("rejects a context read even with a matching provider", async () => {
    const Value = createContext<boolean>()

    const Child = memo(
      () => null,
      () => use(Value),
    )

    const app = (
      <Value value={true}>
        <Child />
      </Value>
    )

    const { rerender } = render(app)

    await expect(rerender(app)).rejects.toThrow(USE_IN_MEMO_COMPARATOR_ERROR)
  })
})

describe("use-event-callback", () => {
  it("reads the nearest provider without subscribing the component or calling effect", async () => {
    const log: Array<string> = []

    const Label = createContext<string>()
    // biome-ignore lint/style/useNamingConvention: Provider is the public context alias property.
    const providerAlias = { Provider: Label }
    const eventValue = Signal("first")
    let read: () => string

    const Child = () => {
      log.push("render")
      read = useEvent(() => use(providerAlias))
      return null
    }

    const App = () => {
      useEffect(() => {
        log.push(`event:${read()}`, `effect:${use(Label)}`)
      }, [])
      return (
        <Label value={use(eventValue)}>
          <Child />
        </Label>
      )
    }

    const { act, rerender } = render(
      <Label value="caller">
        <App />
      </Label>,
    )
    expect(log).toStrictEqual(["render", "event:first", "effect:caller"])

    await act(() => eventValue.write("second"))
    expect(log).toStrictEqual(["render", "event:first", "effect:caller"])

    await rerender(
      <Label value="updated caller">
        <App />
      </Label>,
    )
    expect(log).toStrictEqual([
      "render",
      "event:first",
      "effect:caller",
      "event:second",
      "effect:updated caller",
    ])
  })
})
