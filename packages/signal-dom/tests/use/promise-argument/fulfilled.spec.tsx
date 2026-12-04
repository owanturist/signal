import { Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  SuspenseBoundary,
  keyed,
  lazy,
  memo,
  mount,
  use,
  useEffect,
  useMemo,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { readPromise } from "../../fixtures/uncompiled"
import { deferred, render } from "../../helpers"

describe("component-render", () => {
  it.each(["ready", 0, false, null, undefined])(
    "returns %s immediately without showing the fallback",
    (value) => {
      const log: Array<string> = []

      const promise = Promise.resolve(value)
      Object.assign(promise, { status: "fulfilled", value })
      Object.freeze(promise)

      const Fallback = () => {
        log.push("fallback")

        return <p>loading</p>
      }

      const Content = () => {
        log.push("content")

        return <p>{String(use(promise))}</p>
      }

      render(
        <SuspenseBoundary fallback={<Fallback />}>
          <Content />
        </SuspenseBoundary>,
      )

      expect(screen.getByText(String(value))).toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["content"])
    },
  )
})

describe("use-reader-callback (use(reader))", () => {
  it("returns the available value", () => {
    const log: Array<string> = []

    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    const Content = () => {
      const value = use(() => use(promise))
      log.push(value)

      return <p>{value}</p>
    }

    render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("returns the available value once and retains it", () => {
    const log: Array<string> = []

    const promise = Promise.resolve("ready")
    Object.assign(promise, {
      status: "fulfilled",
      value: "ready",
    })
    const tick = Signal(0)

    const Content = () => {
      const value = useRef(() => {
        log.push("init")

        return use(promise)
      })

      return (
        <p>
          {value}:{use(tick)}
        </p>
      )
    }

    const { act } = render(<Content />)

    expect(screen.getByText("ready:0")).toBeInTheDocument()
    expect(log).toStrictEqual(["init"])

    act(() => {
      tick.write(1)
    })

    expect(screen.getByText("ready:1")).toBeInTheDocument()
    expect(log).toStrictEqual(["init"])
  })
})

describe("effect-callback", () => {
  it("rejects render-only reads even when the value is available", () => {
    const log: Array<string> = []

    const promise = Promise.resolve("ready")
    Object.assign(promise, {
      status: "fulfilled",
      value: "ready",
    })

    const Content = () => {
      useEffect(() => {
        log.push("effect")

        use(promise)
      }, [])

      return <p>ready</p>
    }

    expect(() => mount(<Content />)).toThrow(
      new Error('Call "use(promise)" only while a component renders.'),
    )
    expect(log).toStrictEqual(["effect"])
  })
})

describe("effect-cleanup", () => {
  it("rejects render-only reads even when the value is available", () => {
    const log: Array<string> = []

    const promise = Promise.resolve("ready")
    Object.assign(promise, {
      status: "fulfilled",
      value: "ready",
    })

    const Content = () => {
      useEffect(() => {
        log.push("effect")

        return () => {
          log.push("cleanup")

          use(promise)
        }
      }, [])

      return null
    }

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual(["effect"])

    expect(unmount).toThrow(new Error('Call "use(promise)" only while a component renders.'))

    expect(log).toStrictEqual(["effect", "cleanup"])
  })
})

describe("dom-ref-callback", () => {
  it("rejects render-only reads on attach and detach", () => {
    const log: Array<HTMLParagraphElement | null> = []

    const value = deferred<string>()
    const promise = Object.assign(value.promise, { status: "fulfilled", value: "ready" })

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
    Object.assign(promise, {
      status: "fulfilled",
      value: "ready",
    })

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
    Object.assign(promise, {
      status: "fulfilled",
      value: "ready",
    })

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
    Object.assign(promise, {
      status: "fulfilled",
      value: "ready",
    })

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
  it("rejects reads without a rendering component", () => {
    const promise = Promise.resolve(1)

    expect(() => use(promise)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
    expect(promise).not.toHaveProperty("status")
  })

  it("rejects a tagged available value without a rendering component", () => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    expect(() => use(promise)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
  })
})

describe("render-callback-prop", () => {
  it("returns the available value", () => {
    const log: Array<string> = []

    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    const Content = ({ read }: { read: () => string }) => {
      const value = read()
      log.push(value)

      return <p>{value}</p>
    }

    const Parent = () => <Content read={() => use(promise)} />

    render(<Parent />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])
  })
})

describe("error-fallback-callback", () => {
  it("reads the available value during fallback rendering", () => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    const Broken = () => {
      throw new Error("Failed.")
    }

    render(
      <ErrorBoundary fallback={() => <p>{use(promise)}</p>}>
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
  })
})

describe("without-compiler", () => {
  it("reads an available value using the caller owner without a transform", () => {
    const log: Array<string> = []

    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    const Content = () => {
      const result = readPromise(promise)
      log.push(result)

      return <p>{result}</p>
    }

    render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])
  })
})

describe("keyed-callback", () => {
  it("returns the available value using the executing render owner", () => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    const Content = () => <p>{keyed("value", () => use(promise))}</p>

    render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
  })
})

describe("readable-read", () => {
  it("rejects promise access from an ownerless property binding", () => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })
    const title = { read: () => use(promise) }

    expect(() =>
      render(
        <button type="button" title={title}>
          preview
        </button>,
      ),
    ).toThrow(new Error('Call "use" in the component body instead of a DOM property binding.'))
  })

  it("rejects nested promise access even when the value is available", () => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    const Content = () => <p>{use({ read: () => use(promise) })}</p>

    expect(() => render(<Content />)).toThrow(
      new Error(
        'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
      ),
    )
  })
})

describe("lazy-loader", () => {
  it("rejects promise access without lending the loader a render owner", () => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })
    const Content = lazy(() => {
      use(promise)
      return Promise.resolve({ default: () => <p>ready</p> })
    })

    expect(() => render(<Content />)).toThrow(
      new Error('Call "use" in the component body instead of a "lazy" loader.'),
    )
  })
})

describe("use-memo-factory", () => {
  it("returns the available value immediately", () => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })

    const App = () => <p>{useMemo(() => use(promise), [])}</p>

    render(<App />)

    expect(screen.getByRole("paragraph")).toHaveTextContent("ready")
  })
})

describe("memo-comparator", () => {
  it("rejects a fulfilled promise", () => {
    const promise = Promise.resolve(true)
    Object.assign(promise, { status: "fulfilled", value: true })

    const Child = memo(
      () => null,
      () => use(promise),
    )

    const { rerender } = render(<Child />)

    expect(() => rerender(<Child />)).toThrow(
      new Error('Cannot call "use" inside a "memo" comparator.'),
    )
  })
})
