import {
  ErrorBoundary,
  SuspenseBoundary,
  keyed,
  lazy,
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
  it.each([new Error("request failed"), null, undefined])(
    "throws the exact reason %s without suspending",
    async (reason) => {
      const promise = Promise.reject<string>(reason)
      Object.assign(promise, { status: "rejected", reason })
      Object.freeze(promise)

      promise.catch(() => undefined)

      const Content = () => <p>{use(promise)}</p>

      await expect(async () => mount(<Content />)).rejects.toBe(reason)
    },
  )
})

describe("use-reader-callback (use(reader))", () => {
  it("throws the exact promise rejection reason", async () => {
    const failure = new Error("request failed")
    const promise = new Promise<string>(() => undefined)
    Object.assign(promise, {
      status: "rejected",
      reason: failure,
    })

    const Content = () => {
      const value = use(() => use(promise))

      return <p>{value}</p>
    }

    await expect(async () => mount(<Content />)).rejects.toBe(failure)
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it.each([new Error("request failed"), null, undefined])(
    "throws the exact reason %s",
    async (reason) => {
      const promise = Promise.reject<string>(reason)
      Object.assign(promise, {
        status: "rejected",
        reason,
      })

      promise.catch(() => undefined)

      const Content = () => {
        const value = useRef(() => use(promise))

        return <p>{value}</p>
      }

      await expect(async () => mount(<Content />)).rejects.toBe(reason)
    },
  )
})

describe("effect-callback", () => {
  it("rejects promise access outside component rendering", () => {
    const log: Array<string> = []

    const promise = new Promise<string>(() => undefined)
    Object.assign(promise, {
      status: "rejected",
      reason: new Error("request failed"),
    })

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
    Object.assign(promise, {
      status: "rejected",
      reason: new Error("request failed"),
    })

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
  it("rejects render-only reads instead of throwing the reason on attach and detach", () => {
    const log: Array<HTMLParagraphElement | null> = []

    const value = deferred<string>()
    const promise = Object.assign(value.promise, {
      status: "rejected",
      reason: new Error("request failed"),
    })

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
      status: "rejected",
      reason: new Error("request failed"),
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
      status: "rejected",
      reason: new Error("request failed"),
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
      status: "rejected",
      reason: new Error("request failed"),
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
  it("rejects promise access outside component rendering", () => {
    const promise = new Promise<string>(() => undefined)
    Object.assign(promise, {
      status: "rejected",
      reason: new Error("request failed"),
    })

    expect(() => use(promise)).toThrow(
      new Error(
        'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
      ),
    )
  })
})

describe("render-callback-prop", () => {
  it("throws the exact promise rejection reason", async () => {
    const failure = new Error("request failed")
    const promise = new Promise<string>(() => undefined)
    Object.assign(promise, {
      status: "rejected",
      reason: failure,
    })

    const Content = ({ read }: { read: () => string }) => {
      const value = read()

      return <p>{value}</p>
    }

    const Parent = () => <Content read={() => use(promise)} />

    await expect(async () => mount(<Parent />)).rejects.toBe(failure)
  })
})

describe("error-fallback-callback", () => {
  it("throws the exact reason into the enclosing boundary", () => {
    const log: Array<unknown> = []

    const reason = Symbol("Fallback promise failed.")
    const promise = Promise.reject<never>(reason)
    Object.assign(promise, { status: "rejected", reason })
    promise.catch(() => undefined)

    const Broken = () => {
      throw new Error("Failed.")
    }

    render(
      <ErrorBoundary
        fallback={({ error }) => {
          log.push(error)

          return <p>outer fallback</p>
        }}
      >
        <ErrorBoundary fallback={() => use(promise)}>
          <Broken />
        </ErrorBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("outer fallback")).toBeInTheDocument()
    expect(log).toStrictEqual([reason])
  })
})

describe("without-compiler", () => {
  it("throws the exact reason without a transform", async () => {
    const failure = new Error("failed")
    const promise = new Promise<string>(() => undefined)
    Object.assign(promise, {
      status: "rejected",
      reason: failure,
    })

    const Content = () => readPromise(promise)

    await expect(async () => mount(<Content />)).rejects.toBe(failure)
  })
})

describe("keyed-callback", () => {
  it("throws the exact reason using the executing render owner", () => {
    const failure = new Error("failed")
    const promise = Promise.resolve("unused")
    Object.assign(promise, {
      status: "rejected",
      reason: failure,
    })

    const Content = () => <p>{keyed("value", () => use(promise))}</p>

    expect(() => render(<Content />)).toThrow(failure)
  })
})

describe("readable-read", () => {
  it("rejects promise access from an ownerless property binding", () => {
    const promise = Promise.resolve("unused")
    Object.assign(promise, {
      status: "rejected",
      reason: new Error("failed"),
    })
    const title = { read: () => use(promise) }

    expect(() =>
      render(
        <button type="button" title={title}>
          preview
        </button>,
      ),
    ).toThrow(new Error('Call "use" in the component body instead of a DOM property binding.'))
  })

  it("rejects nested promise access instead of throwing the rejection reason", () => {
    const promise = Promise.resolve("unused")
    Object.assign(promise, {
      status: "rejected",
      reason: new Error("failed"),
    })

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
    const promise = Promise.resolve("unused")
    Object.assign(promise, {
      status: "rejected",
      reason: new Error("failed"),
    })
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
  it("passes the exact rejection reason to the error boundary", () => {
    const log: Array<unknown> = []

    const reason = Symbol("failed")
    const promise = new Promise<string>(() => undefined)
    Object.assign(promise, { status: "rejected", reason })

    const App = () => <p>{useMemo(() => use(promise), [])}</p>

    render(
      <ErrorBoundary
        fallback={({ error }) => {
          log.push(error)
          return "fallback"
        }}
      >
        <App />
      </ErrorBoundary>,
    )

    expect(screen.getByText("fallback")).toBeInTheDocument()
    expect(log).toStrictEqual([reason])
  })

  it("passes the exact rejection reason to the error boundary after suspension", async () => {
    const log: Array<unknown> = []

    const reason = Symbol("failed")
    const { promise, reject } = deferred<string>()

    const App = () => <p>{useMemo(() => use(promise), [])}</p>

    const { act } = render(
      <ErrorBoundary
        fallback={({ error }) => {
          log.push(error)
          return "fallback"
        }}
      >
        <SuspenseBoundary fallback="loading">
          <App />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      reject(reason)
      await promise.catch(() => undefined)
    })

    expect(screen.getByText("fallback")).toBeInTheDocument()
    expect(log).toStrictEqual([reason])
  })
})
