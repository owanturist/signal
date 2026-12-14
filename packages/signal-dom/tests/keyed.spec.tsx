import { type ReadableSignal, Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  type Key,
  type Node,
  keyed,
  lazy,
  use,
  useEffect,
  useMemo,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "./helpers"

describe("use-reader-callback (use(reader))", () => {
  it.each([
    {
      outcome: "returns",
      complete: (_failure: Error) => undefined,
      verify: (run: VoidFunction, _failure: Error) => expect(run).not.toThrow(),
    },
    {
      outcome: "throws",
      complete: (failure: Error) => {
        throw failure
      },
      verify: (run: VoidFunction, failure: Error) => expect(run).toThrow(failure),
    },
  ])(
    "preserves the identity of a following hook after a callback $outcome",
    async ({ complete, verify }) => {
      const log: Array<unknown> = []

      const tick = Signal(0)
      const failure = new Error("scope failed")

      const Content = () => {
        const value = use(tick)

        use(() => {
          verify(() => keyed(value, () => complete(failure)), failure)
        })

        const saved = useRef(() => {
          log.push("initialize")
          return value
        })

        log.push(saved)

        return (
          <p>
            {saved}:{value}
          </p>
        )
      }

      const { act } = render(<Content />)

      expect(screen.getByText("0:0")).toBeInTheDocument()
      expect(log).toStrictEqual(["initialize", 0])

      await act(() => {
        tick.write(1)
      })

      expect(screen.getByText("0:1")).toBeInTheDocument()
      expect(log).toStrictEqual(["initialize", 0, 0])
    },
  )
})

describe("use-ref-initializer (useRef(init))", () => {
  it.each([
    {
      outcome: "returns",
      complete: (_failure: Error) => undefined,
      verify: (run: VoidFunction, _failure: Error) => expect(run).not.toThrow(),
    },
    {
      outcome: "throws",
      complete: (failure: Error) => {
        throw failure
      },
      verify: (run: VoidFunction, failure: Error) => expect(run).toThrow(failure),
    },
  ])(
    "preserves the identity of a following hook after a callback $outcome",
    async ({ complete, verify }) => {
      const log: Array<unknown> = []

      const tick = Signal(0)
      const failure = new Error("scope failed")

      const Content = () => {
        const value = use(tick)
        useRef(() => {
          verify(() => keyed("initializer", () => complete(failure)), failure)
        })
        const saved = useRef(() => {
          log.push("initialize")
          return value
        })
        log.push(saved)

        return (
          <p>
            {saved}:{value}
          </p>
        )
      }

      const { act } = render(<Content />)

      expect(screen.getByText("0:0")).toBeInTheDocument()
      expect(log).toStrictEqual(["initialize", 0])

      await act(() => {
        tick.write(1)
      })

      expect(screen.getByText("0:1")).toBeInTheDocument()
      expect(log).toStrictEqual(["initialize", 0, 0])
    },
  )
})

describe("effect-callback", () => {
  it("keys the returned node", () => {
    const log: Array<unknown> = []

    const Content = () => {
      useEffect(() => {
        log.push(keyed("node", () => <p />).key)
      }, [])

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual(["node"])
  })
})

describe("effect-cleanup", () => {
  it("keys the returned node", () => {
    const log: Array<unknown> = []

    const Content = () => {
      useEffect(
        () => () => {
          log.push(keyed("cleanup", () => <p />).key)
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
  it("keys the returned node", () => {
    const log: Array<unknown> = []

    const Content = () => (
      <p
        ref={() => {
          log.push(keyed("node", () => <p />).key)
        }}
      />
    )

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual(["node"])

    unmount()

    expect(log).toStrictEqual(["node", "node"])
  })
})

describe("event-handler", () => {
  it("keys the returned node", async () => {
    const log: Array<unknown> = []

    const user = userEvent.setup()

    const Content = () => (
      <button
        type="button"
        onClick={() => {
          log.push(keyed("node", () => <p />).key)
        }}
      >
        key node
      </button>
    )

    render(<Content />)

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "key node" }))

    expect(log).toStrictEqual(["node"])
  })
})

describe("timer-callback", () => {
  it("keys the returned node", () => {
    const log: Array<unknown> = []

    vi.useFakeTimers()

    const Content = () => {
      setTimeout(() => {
        log.push(keyed("node", () => <p />).key)
      }, 0)

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    vi.runAllTimers()

    expect(log).toStrictEqual(["node"])

    vi.useRealTimers()
  })
})

describe("promise-continuation", () => {
  it("keys the returned node", async () => {
    const log: Array<unknown> = []

    let completion: Promise<void> | undefined

    const Content = () => {
      completion = Promise.resolve().then(() => {
        log.push(keyed("node", () => <p />).key)
      })

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    await completion

    expect(log).toStrictEqual(["node"])
  })
})

describe("readable-read", () => {
  it("keys the returned node", () => {
    const log: Array<unknown> = []

    const readable: ReadableSignal<Node> = {
      read() {
        const node = keyed("node", () => <p />)
        log.push(node.key)

        return node
      },
    }

    render(readable)

    expect(log).toStrictEqual(["node"])
  })
})

describe("lazy-loader", () => {
  it("keys the returned node", () => {
    const log: Array<unknown> = []

    const Ready = () => null

    const Content = lazy(() => {
      log.push(keyed("node", () => <Ready />).key)

      const module = { default: Ready }
      const promise = Promise.resolve(module)
      Object.assign(promise, { status: "fulfilled", value: module })

      return promise
    })

    render(<Content />)

    expect(log).toStrictEqual(["node"])
  })
})

describe("render-callback-prop", () => {
  it("scopes independent retained values in the executing child", async () => {
    const log: Array<string> = []

    const source = Signal(0)

    const Content = ({ read }: { read: (key: string, value: number) => number }) => {
      const value = use(source)
      log.push("child")

      return (
        <p>
          {read("first", value)}:{read("second", value + 10)}:{value}
        </p>
      )
    }

    const Parent = () => <Content read={(key, value) => keyed(key, () => useRef(value))} />

    const { act } = render(<Parent />)

    expect(screen.getByText("0:10:0")).toBeInTheDocument()
    expect(log).toStrictEqual(["child"])

    await act(() => {
      source.write(1)
    })

    expect(screen.getByText("0:10:1")).toBeInTheDocument()
    expect(log).toStrictEqual(["child", "child"])
  })
})

describe("standalone-call", () => {
  it("keys a node without creating a hook owner", () => {
    const node = keyed("item", () => <p>ready</p>)

    expect(node).toHaveProperty("key", "item")
  })
})

describe("public-types", () => {
  it("accepts string or numeric keys and preserves the callback result", () => {
    expectTypeOf<Key>().toEqualTypeOf<number | string>()
    expectTypeOf<symbol>().not.toExtend<Key>()
    expectTypeOf<object>().not.toExtend<Key>()
    expectTypeOf<Extract<null | undefined, Key>>().toEqualTypeOf<never>()
    expectTypeOf(keyed).parameter(0).toEqualTypeOf<Key>()
    expectTypeOf(keyed("item", () => ({ label: "ready" }))).toEqualTypeOf<{ label: string }>()
    expectTypeOf(keyed(0, () => "ready" as const)).toEqualTypeOf<"ready">()
  })
})

describe("error-fallback-callback", () => {
  it("keeps fallback hook values with their keys through reorder", async () => {
    const order = Signal<ReadonlyArray<string>>(["first", "second"])

    const Broken = () => {
      throw new Error("Failed.")
    }

    const { act } = render(
      <ErrorBoundary
        fallback={() => (
          <output aria-label="Order">
            {use(order).map((item, index) =>
              keyed(item, () => (
                <span>
                  {item}:{useRef(index)}
                </span>
              )),
            )}
          </output>
        )}
      >
        <Broken />
      </ErrorBoundary>,
    )

    const output = screen.getByRole("status", { name: "Order" })
    expect(output).toHaveTextContent("first:0second:1")

    await act(() => order.write(["second", "first"]))

    expect(output).toHaveTextContent("second:1first:0")
  })
})

describe("use-memo-factory", () => {
  it("restores the identity of the following hook", async () => {
    const log: Array<string> = []

    const tick = Signal(0)
    const App = () => {
      const value = use(tick)
      useMemo(() => keyed(value, () => value), [value])
      useRef(() => log.push("initialize"))
      return null
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["initialize"])
    await act(() => tick.write(1))
    expect(log).toStrictEqual(["initialize"])
  })
})
