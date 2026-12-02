import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, lazy, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { readReader } from "../../fixtures/uncompiled"
import { deferred, render } from "../../helpers"

describe("component-render", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => {
      log.push(use((monitor) => source.read(monitor)))

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => {
      log.push(use(() => use((monitor) => source.read(monitor))))

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => {
      useRef(() => {
        log.push(use((monitor) => source.read(monitor)))
      })

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("effect-callback", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => {
      useEffect(() => {
        log.push(use((monitor) => source.read(monitor)))
      }, [])

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("effect-cleanup", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => {
      useEffect(
        () => () => {
          log.push(use((monitor) => source.read(monitor)))
        },
        [],
      )

      return null
    }

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual([])

    unmount()

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("dom-ref-callback", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => (
      <p
        ref={() => {
          log.push(use((monitor) => source.read(monitor)))
        }}
      />
    )

    render(<Content />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("event-handler", () => {
  it("returns the promise without unwrapping or instrumenting it", async () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)
    const user = userEvent.setup()

    const Content = () => (
      <button
        type="button"
        onClick={() => {
          log.push(use((monitor) => source.read(monitor)))
        }}
      >
        read promise
      </button>
    )

    render(<Content />)

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "read promise" }))

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("timer-callback", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)
    vi.useFakeTimers()

    const Content = () => {
      setTimeout(() => {
        log.push(use((monitor) => source.read(monitor)))
      }, 0)

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    vi.runAllTimers()

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")

    vi.useRealTimers()
  })
})

describe("promise-continuation", () => {
  it("returns the promise without unwrapping or instrumenting it", async () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)
    let completion: Promise<void> | undefined

    const Content = () => {
      completion = Promise.resolve().then(() => {
        log.push(use((monitor) => source.read(monitor)))
      })

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    await completion

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("standalone-call", () => {
  it("returns the promise unchanged without suspending or assigning status", () => {
    const value = deferred<string>()
    const result = use(() => value.promise)

    expect(result).toBe(value.promise)
    expectTypeOf(result).toEqualTypeOf<Promise<string>>()
    expect(result).not.toHaveProperty("status")
  })
})

describe("render-callback-prop", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = ({ readValue }: { readValue: VoidFunction }) => {
      readValue()

      return null
    }

    const Parent = () => (
      <Content
        readValue={() => {
          log.push(use((monitor) => source.read(monitor)))
        }}
      />
    )

    render(<Parent />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("without-compiler", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => {
      log.push(readReader((monitor) => source.read(monitor)))

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})

describe("readable-read", () => {
  it("returns the identical promise without instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = Promise.resolve("value")
    const nested = {
      read() {
        log.push(use(() => promise))
        return "ready"
      },
    }

    render(<p>{use(nested)}</p>)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
  })
})

describe("lazy-loader", () => {
  it("returns the identical promise without instrumenting it", async () => {
    const log: Array<unknown> = []

    const promise = Promise.resolve("value")
    const Loaded = () => <p>ready</p>
    const Content = lazy(() => {
      log.push(use(() => promise))
      return Promise.resolve({ default: Loaded })
    })

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([promise])

    await act(async () => undefined)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
  })
})
