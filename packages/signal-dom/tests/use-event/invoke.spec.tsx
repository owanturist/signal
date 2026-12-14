import { createContext, memo, use, useEffect, useEvent } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../helpers"

const USE_EVENT_INVOKED_DURING_RENDER_ERROR = new Error(
  'Cannot call "useEvent callback" while rendering.',
)

describe("component-render", () => {
  it("rejects direct invocation of a committed callback during another root's render", () => {
    const body = vi.fn(() => "result")
    let invoke: () => string

    const Owner = () => {
      invoke = useEvent(body)
      return null
    }

    render(<Owner />)

    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: Exercise an event called through a helper during another root’s render.
    const call = () => invoke()
    const App = () => <p>{call()}</p>

    expect(() => render(<App />)).toThrow(USE_EVENT_INVOKED_DURING_RENDER_ERROR)
    expect(body).not.toHaveBeenCalled()
    expect(call()).toBe("result")
  })

  it("rejects invocation from a DOM binding's signal reader", () => {
    const body = vi.fn(() => "result")
    let invoke: () => string

    const Owner = () => {
      invoke = useEvent(body)
      return null
    }

    render(<Owner />)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: Exercise runtime rejection when a DOM binding reader calls an event.
    const title = { read: () => invoke() }

    expect(() => render(<p title={title} />)).toThrow(USE_EVENT_INVOKED_DURING_RENDER_ERROR)
    expect(body).not.toHaveBeenCalled()
  })
})

describe("use-event-callback", () => {
  it("restores the outer event's provider across inner returns and throws", () => {
    const log: Array<string> = []

    const Label = createContext<string>()

    const Child = ({ invoke }: { invoke: (read: (fail: boolean) => string) => void }) => {
      const read = useEvent((fail: boolean) => {
        const label = use(Label)
        if (fail) {
          throw new Error(label)
        }
        return label
      })
      useEffect(() => {
        invoke(read)
      }, [invoke])
      return null
    }

    const App = () => {
      const invoke = useEvent((read: (fail: boolean) => string) => {
        log.push(read(false), use(Label))
        expect(() => read(true)).toThrow(new Error("inner"))
        log.push(use(Label))
      })
      return (
        <Label value="inner">
          <Child invoke={invoke} />
        </Label>
      )
    }

    render(
      <Label value="outer">
        <App />
      </Label>,
    )

    expect(log).toStrictEqual(["inner", "outer", "outer"])
  })
})

describe("effect-callback", () => {
  it("publishes the parent's update before a newly mounted child's effect invokes it", async () => {
    const log: Array<string> = []

    const Child = ({ read }: { read: () => string }) => {
      useEffect(() => {
        log.push(read())
      }, [read])
      return null
    }

    const App = ({ value }: { value: string }) => {
      const read = useEvent(() => value)
      return value === "B" ? <Child read={read} /> : null
    }

    const { rerender } = render(<App value="A" />)
    expect(log).toStrictEqual([])

    await rerender(<App value="B" />)
    expect(log).toStrictEqual(["B"])
  })
})

describe("dom-ref-callback", () => {
  it("publishes the incoming callback and providers before first and replacement attachments", async () => {
    const log: Array<string> = []

    const Label = createContext<string>()

    const Child = ({ value }: { value: string }) => {
      const read = useEvent(() => `${value}/${use(Label)}`)
      useEffect(() => {
        log.push(`effect:${value}`)
      }, [value])
      return (
        <p
          ref={(element) => {
            if (element !== null) {
              log.push(`ref:${read()}`)
            }
          }}
        >
          {value}
        </p>
      )
    }

    const App = ({ value }: { value: string }) => (
      <Label value={`provider ${value}`}>
        <Child value={value} />
      </Label>
    )

    const { rerender } = render(<App value="A" />)
    expect(log).toStrictEqual(["ref:A/provider A", "effect:A"])

    await rerender(<App value="B" />)
    expect(log).toStrictEqual(["ref:A/provider A", "effect:A", "ref:B/provider B", "effect:B"])
  })

  it("calls the previous event during child removal and the incoming event on replacement attachment", async () => {
    const log: Array<string> = []

    const Label = createContext<string>()

    const Child = ({ read }: { read: () => string }) => {
      useEffect(
        () => () => {
          log.push(`cleanup:${read()}`)
        },
        [read],
      )
      return (
        <p
          ref={(node) => {
            if (node === null) {
              log.push(`detach:${read()}`)
            }
          }}
        >
          child
        </p>
      )
    }

    const Parent = ({ value }: { value: string }) => {
      const read = useEvent(() => `${value}/${use(Label)}`)
      return (
        <section
          aria-label="retained"
          ref={(node) => {
            const phase = node === null ? "retained detach" : "attach"
            log.push(`${phase}:${read()}`)
          }}
        >
          {value === "A" && <Child read={read} />}
        </section>
      )
    }

    const App = ({ value }: { value: string }) => (
      <Label value={`provider ${value}`}>
        <Parent value={value} />
      </Label>
    )

    const { rerender } = render(<App value="A" />)
    const retained = screen.getByRole("region", { name: "retained" })
    expect(log).toStrictEqual(["attach:A/provider A"])
    expect(screen.getByText("child")).toBeInTheDocument()

    await rerender(<App value="B" />)

    expect(screen.getByRole("region", { name: "retained" })).toBe(retained)
    expect(screen.queryByText("child")).not.toBeInTheDocument()
    expect(log).toStrictEqual([
      "attach:A/provider A",
      "detach:A/provider A",
      "cleanup:A/provider A",
      "retained detach:B/provider B",
      "attach:B/provider B",
    ])
  })
})

describe("event-handler", () => {
  it("forwards the actual event and native receiver", async () => {
    const body = vi.fn()
    const user = userEvent.setup()

    const App = () => {
      const click = useEvent(function (this: HTMLButtonElement, event: MouseEvent) {
        body(this, event.currentTarget, event)
      })
      return (
        <button type="button" onClick={click}>
          Invoke
        </button>
      )
    }

    render(<App />)
    const button = screen.getByRole("button", { name: "Invoke" })
    await user.click(button)

    expect(body).toHaveBeenCalledExactlyOnceWith(button, button, expect.any(MouseEvent))
  })

  it("guards synchronous dispatch during a different component's render", () => {
    const body = vi.fn()
    const caught = vi.fn()

    const Owner = () => {
      const invoke = useEvent(body)
      return (
        <button
          type="button"
          onClick={() => {
            try {
              invoke()
            } catch (error) {
              caught(error)
            }
          }}
        >
          Invoke
        </button>
      )
    }

    render(<Owner />)
    const button = screen.getByRole("button", { name: "Invoke" })

    const App = () => {
      button.click()
      return null
    }

    render(<App />)

    expect(caught).toHaveBeenCalledExactlyOnceWith(USE_EVENT_INVOKED_DURING_RENDER_ERROR)
    expect(body).not.toHaveBeenCalled()
    button.click()
    expect(body).toHaveBeenCalledOnce()
  })
})

describe("timer-callback", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("calls the updated callback from a timer that holds the original function", async () => {
    const log: Array<string> = []

    const App = ({ value }: { value: string }) => {
      const save = useEvent(() => {
        log.push(value)
      })
      useEffect(() => {
        const timer = setTimeout(save, 0)
        return () => clearTimeout(timer)
      }, [])
      return null
    }

    const { rerender } = render(<App value="A" />)
    await rerender(<App value="B" />)
    expect(log).toStrictEqual([])

    vi.runAllTimers()

    expect(log).toStrictEqual(["B"])
  })
})

describe("promise-continuation", () => {
  it("enters the registering provider at each invocation across an await", async () => {
    const log: Array<string> = []

    const Label = createContext<string>()
    let continuation = Promise.resolve()

    const App = () => {
      const read = useEvent(() => use(Label))
      const invoke = useEvent(async () => {
        log.push(use(Label))
        await Promise.resolve()
        log.push(read())
      })
      useEffect(() => {
        continuation = Promise.resolve().then(invoke)
      }, [])
      return null
    }

    render(
      <Label value="registered">
        <App />
      </Label>,
    )
    await continuation

    expect(log).toStrictEqual(["registered", "registered"])
  })
})

describe("standalone-call", () => {
  it("forwards this and all arguments once and returns the exact result", () => {
    const body = vi.fn()
    const result = {}
    const receiver = { id: 1 }
    let invoke: (this: typeof receiver, label: string, count: number) => object

    const App = () => {
      invoke = useEvent(function (this: typeof receiver, label: string, count: number) {
        body(this, label, count)
        return result
      })
      return null
    }

    render(<App />)

    const call = () => invoke.call(receiver, "save", 2)
    expect(call()).toBe(result)
    expect(body).toHaveBeenCalledExactlyOnceWith(receiver, "save", 2)
  })

  it("returns a promise unchanged and preserves its rejection reason", async () => {
    const failure = new Error("rejected")
    const promise = Promise.reject<never>(failure)
    let invoke: () => Promise<never>

    const App = () => {
      invoke = useEvent(() => promise)
      return null
    }

    render(<App />)
    const call = () => invoke()
    const result = call()

    expect(result).toBe(promise)
    await expect(result).rejects.toBe(failure)
  })

  it("propagates a synchronous throw to the invoking caller", () => {
    const failure = new Error("thrown")
    let invoke: VoidFunction

    const App = () => {
      invoke = useEvent(() => {
        throw failure
      })
      return null
    }

    render(<App />)

    expect(() => invoke()).toThrow(failure)
  })
})

describe("memo-comparator", () => {
  it("guards both direct calls and calls through synchronous JSX dispatch", async () => {
    const body = vi.fn()
    const checked = vi.fn()
    let invoke: VoidFunction

    const Owner = () => {
      const run = useEvent(body)
      invoke = run
      return (
        <button
          type="button"
          onClick={() => {
            expect(run).toThrow(USE_EVENT_INVOKED_DURING_RENDER_ERROR)
            checked()
          }}
        >
          Invoke
        </button>
      )
    }

    render(<Owner />)
    const button = screen.getByRole("button", { name: "Invoke" })

    const App = memo(
      ({ value }: { value: string }) => <p>{value}</p>,
      () => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: Exercise runtime rejection when a memo comparator calls an event.
        expect(invoke).toThrow(USE_EVENT_INVOKED_DURING_RENDER_ERROR)
        button.click()
        return false
      },
    )

    const { rerender } = render(<App value="A" />)
    await rerender(<App value="B" />)

    expect(checked).toHaveBeenCalledOnce()
    expect(body).not.toHaveBeenCalled()
  })
})
