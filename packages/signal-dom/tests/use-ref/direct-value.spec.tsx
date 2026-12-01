import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { Ref } from "../fixtures/uncompiled"
import { render, text } from "../helpers"

describe("effect-callback", () => {
  it("rejects calls outside component rendering", () => {
    const App = () => {
      useEffect(() => {
        useRef(1)
      }, [])

      return <div />
    }

    expect(() => mount(<App />)).toThrow("useRef can only be called while a component renders")
  })
})

describe("effect-cleanup", () => {
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
          expect(() => useRef(1)).toThrow("useRef can only be called while a component renders")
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
          expect(() => useRef(1)).toThrow("useRef can only be called while a component renders")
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

    expect(log).toStrictEqual([new Error("useRef can only be called while a component renders")])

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
        expect(() => useRef(1)).toThrow("useRef can only be called while a component renders")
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
        expect(() => useRef(1)).toThrow("useRef can only be called while a component renders")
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
    expect(() => useRef(1)).toThrow("useRef can only be called while a component renders")
  })
})

describe("render-callback-prop", () => {
  it("retains values in the executing child and resets them after removal", () => {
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

    act(() => {
      source.write(2)
    })

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1, 2])

    act(() => {
      visible.write(false)
    })

    expect(screen.queryByText("1")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1, 2, "parent"])

    act(() => {
      visible.write(true)
    })

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", 1, 2, "parent", "parent", 2])
  })
})

describe("without-compiler", () => {
  it("reports the compiler requirement", () => {
    expect(() => mount(<Ref />)).toThrow("useRef requires the signal-dom hooks compiler.")
  })
})

describe("unkeyed-loop", () => {
  it("rejects duplicate call identities", () => {
    const App = () => {
      for (const value of [1, 2]) {
        useRef(value)
      }

      return <div />
    }

    expect(() => mount(<App />)).toThrow('","ref"] is used twice in one render.')
  })
})

describe("update", () => {
  it("retains object identity and mutations across renders", () => {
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
    expect(refs).toHaveLength(1)
    expect(refs[0]).toStrictEqual({ current: 1 })

    act(root, () => {
      tick.write(1)
    })

    expect(text(root)).toBe("2")
    expect(refs).toHaveLength(2)
    expect(refs[0]).toBe(refs[1])

    root.unmount()
  })

  it.each([0, false, "", null, undefined, 42])(
    "retains %s when later arguments change",
    (initial) => {
      const input = Signal<unknown>(initial)
      const values: Array<unknown> = []

      const App = () => {
        values.push(useRef(use(input)))

        return null
      }

      const root = mount(<App />)

      expect(values).toStrictEqual([initial])

      act(root, () => {
        input.write("changed")
      })
      expect(values).toStrictEqual([initial, initial])

      root.unmount()
    },
  )
})
