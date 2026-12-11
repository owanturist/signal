import { Signal } from "@owanturist/signal"
import {
  SuspenseBoundary,
  keyed,
  lazy,
  mount,
  use,
  useEffect,
  useEvent,
  useMemo,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { readPromise } from "../../fixtures/uncompiled"
import { deferred, render } from "../../helpers"

describe("component-render", () => {
  it("reports the missing suspense boundary", () => {
    const value = deferred<string>()

    const Content = () => <p>{use(value.promise)}</p>

    expect(() => mount(<Content />)).toThrow(
      new Error('A component suspended without a "SuspenseBoundary".'),
    )
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("suspends the caller until the promise is fulfilled", async () => {
    const log: Array<string> = []

    const value = deferred<string>()
    const { promise } = value

    const Content = () => {
      const value = use(() => use(promise))
      log.push(value)

      return <p>{value}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      value.resolve("ready")
      await promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("suspends and retries initialization after fulfillment", async () => {
    const log: Array<string> = []

    const value = deferred<string>()
    const tick = Signal(0)

    const Content = () => {
      const result = useRef(() => {
        log.push("init")

        return use(value.promise)
      })

      return (
        <p>
          {result}:{use(tick)}
        </p>
      )
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["init"])

    await act(async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(screen.getByText("ready:0")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["init", "init"])

    act(() => {
      tick.write(1)
    })

    expect(screen.getByText("ready:1")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "init"])
  })
})

describe("effect-callback", () => {
  it("rejects promise access outside component rendering", () => {
    const log: Array<string> = []

    const promise = new Promise<string>(() => undefined)

    const Content = () => {
      useEffect(() => {
        log.push("effect")
        expect(() => use(promise)).toThrow(
          new Error('Call "use(promise)" only while a component renders.'),
        )
      }, [])

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual(["effect"])
  })
})

describe("effect-cleanup", () => {
  it("rejects promise access outside component rendering", () => {
    const log: Array<string> = []

    const promise = new Promise<string>(() => undefined)

    const Content = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
          expect(() => use(promise)).toThrow(
            new Error('Call "use(promise)" only while a component renders.'),
          )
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
  it("rejects render-only reads on attach and detach", () => {
    const log: Array<HTMLParagraphElement | null> = []

    const value = deferred<string>()
    const promise = Object.assign(value.promise, {})

    const { unmount } = render(
      <p
        ref={(element: HTMLParagraphElement | null) => {
          expect(() => use(promise)).toThrow(
            new Error('Call "use(promise)" only while a component renders.'),
          )

          log.push(element)
        }}
      >
        ready
      </p>,
    )

    const element = screen.getByText("ready")

    expect(log).toStrictEqual([element])

    unmount()

    expect(log).toStrictEqual([element, null])
  })
})

describe("event-handler", () => {
  it("rejects promise access outside component rendering", async () => {
    const log: Array<string> = []

    const promise = new Promise<string>(() => undefined)

    const user = userEvent.setup()

    const Content = () => (
      <button
        type="button"
        onClick={() => {
          log.push("event")
          expect(() => use(promise)).toThrow(
            new Error('Call "use(promise)" only while a component renders.'),
          )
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
  it("rejects promise access outside component rendering", () => {
    const log: Array<string> = []

    const promise = new Promise<string>(() => undefined)

    vi.useFakeTimers()

    const Content = () => {
      setTimeout(() => {
        log.push("timer")
        expect(() => use(promise)).toThrow(
          new Error(
            'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
          ),
        )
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
  it("rejects promise access outside component rendering", async () => {
    const log: Array<string> = []

    const promise = new Promise<string>(() => undefined)

    let continuation = Promise.resolve()

    const Content = () => {
      continuation = Promise.resolve().then(() => {
        log.push("continuation")
        expect(() => use(promise)).toThrow(
          new Error(
            'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
          ),
        )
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
  it("rejects before observing the promise", () => {
    const promise = new Promise<string>(() => undefined)

    expect(() => use(promise)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
    expect(promise).not.toHaveProperty("status")
  })
})

describe("render-callback-prop", () => {
  it("suspends the caller until the promise is fulfilled", async () => {
    const log: Array<string> = []

    const value = deferred<string>()
    const { promise } = value

    const Content = ({ read }: { read: () => string }) => {
      const value = read()
      log.push(value)

      return <p>{value}</p>
    }

    const Parent = () => <Content read={() => use(promise)} />

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Parent />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      value.resolve("ready")
      await promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])
  })
})

describe("without-compiler", () => {
  it("suspends and retries using the caller owner without a transform", async () => {
    const log: Array<string> = []

    const value = deferred<string>()

    const Content = () => {
      const result = readPromise(value.promise)
      log.push(result)

      return <p>{result}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])
  })
})

describe("keyed-callback", () => {
  it("suspends and retries using the executing render owner", async () => {
    const value = deferred<string>()

    const Content = () => <p>{keyed("value", () => use(value.promise))}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
  })
})

describe("readable-read", () => {
  it("rejects promise access from an ownerless property binding", () => {
    const value = deferred<string>()
    const title = { read: () => use(value.promise) }

    expect(() =>
      render(
        <button type="button" title={title}>
          preview
        </button>,
      ),
    ).toThrow(new Error('Call "use" in the component body instead of a DOM property binding.'))
  })

  it("rejects nested promise access without suspending or observing the promise", () => {
    const value = deferred<string>()

    const Content = () => <p>{use({ read: () => use(value.promise) })}</p>

    expect(() => render(<Content />)).toThrow(
      new Error(
        'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
      ),
    )
    expect(value.promise).not.toHaveProperty("status")
  })
})

describe("lazy-loader", () => {
  it("rejects promise access without lending the loader a render owner", () => {
    const value = deferred<string>()
    const Content = lazy(() => {
      use(value.promise)
      return Promise.resolve({ default: () => <p>ready</p> })
    })

    expect(() => render(<Content />)).toThrow(
      new Error('Call "use" in the component body instead of a "lazy" loader.'),
    )
  })
})

describe("use-memo-factory", () => {
  it("suspends the component and retries the factory after fulfillment", async () => {
    const log: Array<string> = []

    const { promise, resolve } = deferred<string>()
    const tick = Signal(0)

    const App = () => {
      const value = useMemo(() => {
        log.push("factory")
        return use(promise)
      }, [])

      return (
        <p>
          {value}:{use(tick)}
        </p>
      )
    }

    const { act } = render(
      <SuspenseBoundary fallback="loading">
        <App />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByRole("paragraph")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["factory"])

    await act(async () => {
      resolve("ready")
      await promise
    })

    expect(screen.getByRole("paragraph")).toHaveTextContent("ready:0")
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["factory", "factory"])

    act(() => tick.write(1))

    expect(screen.getByRole("paragraph")).toHaveTextContent("ready:1")
    expect(log).toStrictEqual(["factory", "factory"])
  })
})

describe("use-event-callback", () => {
  it("rejects before consulting settlement metadata or subscribing to the promise", () => {
    const pending = deferred<string>()
    const status = vi.fn(() => "pending")
    Object.defineProperty(pending.promise, "status", { get: status })
    const then = vi.spyOn(pending.promise, "then")

    const App = () => {
      const read = useEvent(() => use(pending.promise))
      useEffect(() => {
        read()
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(
      new Error('Call "use(promise)" only while a component renders.'),
    )
    expect(status).not.toHaveBeenCalled()
    expect(then).not.toHaveBeenCalled()
  })
})
