import { Signal } from "@owanturist/signal"
import { use, useEffect, useMemo, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { readReader } from "../../fixtures/uncompiled"
import { render } from "../../helpers"

describe("component-render", () => {
  it("returns the promise without unwrapping or instrumenting it", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const source = Signal(promise)

    const Content = () => {
      const value = use((monitor) => source.read(monitor))
      expectTypeOf(value).toEqualTypeOf<Promise<string>>()
      log.push(value)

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

describe("use-memo-factory", () => {
  it("returns the promise unchanged without suspending", () => {
    const log: Array<unknown> = []

    const promise = new Promise<string>(() => undefined)
    const App = () => {
      log.push(useMemo(() => use(() => promise), []))
      return null
    }

    render(<App />)

    expect(log).toStrictEqual([promise])
    expect(promise).not.toHaveProperty("status")
  })
})
