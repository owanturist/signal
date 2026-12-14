import { type ReadableSignal, Signal } from "@owanturist/signal"
import { ErrorBoundary, keyed, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../helpers"

describe("initial", () => {
  it("shows the fallback without committing sibling DOM, refs, or effects", ({ monitor }) => {
    const log: Array<string> = []

    const element = Signal<Element | null>(null)

    const Sibling = () => {
      useEffect(() => {
        log.push("start")
      }, [])

      return <p ref={element}>sibling</p>
    }

    const Broken = () => {
      throw new Error("render failed")
    }

    const { container } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Sibling />
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(container).not.toHaveTextContent("sibling")
    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([])
  })
})

describe("update", () => {
  it("retries failed content when its parent supplies changed props", async () => {
    const log: Array<string> = []

    const version = Signal(0)

    const Content = ({ value }: { value: number }) => {
      log.push(`render:${value}`)

      if (value === 0) {
        throw new Error("failed")
      }

      useEffect(() => {
        log.push("start")
      }, [])

      return <p>ready</p>
    }

    const App = () => {
      const value = use(version)

      return (
        <ErrorBoundary fallback={<p>failed</p>}>
          <Content value={value} />
        </ErrorBoundary>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0"])

    await act(() => {
      version.write(1)
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0", "render:1", "start"])
  })

  it("retries failed-render dependencies and starts effects only on recovery", async () => {
    const log: Array<string> = []

    const name = Signal("")

    const Content = () => {
      const value = use(name)

      log.push(`render:${value}`)

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      if (value === "") {
        throw new Error("name required")
      }

      return <h1>{value}</h1>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    await act(() => {
      name.write("Alice")
    })

    expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice", "start"])

    await act(() => {
      name.write("")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice", "start", "render:", "stop"])

    await act(() => {
      name.write("Bob")
    })

    expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
    expect(log).toStrictEqual([
      "render:",
      "render:Alice",
      "start",
      "render:",
      "stop",
      "render:Bob",
      "start",
    ])
  })

  it("replaces failed-render dependencies when a retry fails through a different branch", async () => {
    const log: Array<string> = []

    const branch = Signal("first")
    const first = Signal("")
    const second = Signal("")

    const Content = () => {
      const key = use(branch)
      const value = use(key === "first" ? first : second)

      log.push(`${key}:${value}`)

      if (value === "") {
        throw new Error(`${key} missing`)
      }

      return <h1>{value}</h1>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:"])

    await act(() => {
      branch.write("second")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:", "second:"])

    await act(() => {
      first.write("Alice")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:", "second:"])

    await act(() => {
      second.write("Bob")
    })

    expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
    expect(log).toStrictEqual(["first:", "second:", "second:Bob"])
  })
})

describe("errors", () => {
  it("shows the fallback and cleans up committed effects", async () => {
    const log: Array<string> = []

    const broken = Signal(false)

    const Content = () => {
      if (use(broken)) {
        throw new Error("render failed")
      }

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])

    await act(() => {
      broken.write(true)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])
  })
})

describe("unmount", () => {
  it("disposes an active error fallback and failed dependencies", async () => {
    const log: Array<string> = []

    const tick = Signal(0)

    const Content = () => {
      log.push(`attempt:${use(tick)}`)
      throw new Error("failed")
    }

    const Fallback = () => {
      useEffect(() => {
        log.push("fallback:start")
        return () => {
          log.push("fallback:stop")
        }
      }, [])
      return <p>failed</p>
    }

    const { act, unmount } = render(
      <ErrorBoundary fallback={<Fallback />}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["attempt:0", "fallback:start"])

    unmount()
    await act(() => tick.write(1))

    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["attempt:0", "fallback:start", "fallback:stop"])
  })

  it("disconnects recovered content's effects and dependencies", async () => {
    const log: Array<string> = []

    const name = Signal("")

    const Content = () => {
      const value = use(name)

      log.push(`render:${value}`)

      if (value === "") {
        throw new Error("name required")
      }

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <h1>{value}</h1>
    }

    const { act, unmount } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    await act(() => {
      name.write("Bob")
    })

    expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Bob", "start"])

    unmount()

    expect(log).toStrictEqual(["render:", "render:Bob", "start", "stop"])

    await act(() => {
      name.write("Carol")
    })

    expect(log).toStrictEqual(["render:", "render:Bob", "start", "stop"])
  })

  it("clears the fallback when failed children are removed or replaced", async () => {
    const log: Array<string> = []

    const mode = Signal<"broken" | "empty" | "ready">("broken")

    const Broken = () => {
      log.push("render")

      throw new Error("failed")
    }

    const Fallback = () => {
      useEffect(() => {
        log.push("start:fallback")

        return () => {
          log.push("stop:fallback")
        }
      }, [])

      return <p>failed</p>
    }

    const App = () => {
      const value = use(mode)

      return (
        <ErrorBoundary fallback={<Fallback />}>
          {value === "broken" ? <Broken /> : value === "ready" ? <h1>ready</h1> : null}
        </ErrorBoundary>
      )
    }

    const { act, container } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "start:fallback"])

    await act(() => {
      mode.write("empty")
    })

    expect(container).toBeEmptyDOMElement()
    expect(log).toStrictEqual(["render", "start:fallback", "stop:fallback"])

    await act(() => {
      mode.write("broken")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([
      "render",
      "start:fallback",
      "stop:fallback",
      "render",
      "start:fallback",
    ])

    await act(() => {
      mode.write("ready")
    })

    expect(screen.getByRole("heading", { name: "ready" })).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual([
      "render",
      "start:fallback",
      "stop:fallback",
      "render",
      "start:fallback",
      "stop:fallback",
    ])
  })
})

describe("event-handler", () => {
  it("leaves handler errors to the caller while scheduled render errors reach the boundary", async () => {
    const user = userEvent.setup()
    const broken = Signal(false)
    const failure = new Error("handler failed")

    const Content = () => {
      if (use(broken)) {
        throw new Error("render failed")
      }
      return (
        <>
          <button
            type="button"
            onClick={() => {
              throw failure
            }}
          >
            action
          </button>
          <button type="button" onClick={() => broken.write(true)}>
            schedule
          </button>
        </>
      )
    }

    render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("button", { name: "action" })).toBeInTheDocument()

    // Native dispatch preserves the synchronous error asserted here.
    expect(() => screen.getByRole("button", { name: "action" }).click()).toThrow(failure)

    expect(screen.queryByText("failed")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "schedule" }))

    expect(screen.getByText("failed")).toBeInTheDocument()
  })
})

describe("timer-callback", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("leaves timer errors to the caller while timer-scheduled renders use the boundary", async () => {
    const broken = Signal(false)
    const failure = new Error("timer failed")

    const Content = () => {
      if (use(broken)) {
        throw new Error("render failed")
      }
      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()

    setTimeout(() => {
      throw failure
    }, 0)
    expect(() => vi.advanceTimersByTime(0)).toThrow(failure)

    expect(screen.queryByText("failed")).not.toBeInTheDocument()

    setTimeout(() => broken.write(true), 0)
    await act(() => vi.advanceTimersByTime(0))

    expect(screen.getByText("failed")).toBeInTheDocument()
  })
})

describe("promise-continuation", () => {
  it("leaves continuation rejections to the caller while scheduled renders use the boundary", async () => {
    const broken = Signal(false)
    const failure = new Error("continuation failed")

    const Content = () => {
      if (use(broken)) {
        throw new Error("render failed")
      }
      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()

    await expect(
      Promise.resolve().then(() => {
        throw failure
      }),
    ).rejects.toBe(failure)

    expect(screen.queryByText("failed")).not.toBeInTheDocument()

    await act(async () => {
      await Promise.resolve().then(() => broken.write(true))
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
  })
})

describe("changed-key", () => {
  it("replaces failed subscriptions and fallback lifecycle when the boundary key changes", async () => {
    const log: Array<string> = []

    const key = Signal("first")
    const first = Signal(true)
    const second = Signal(true)

    const Content = ({ broken }: { broken: ReadableSignal<boolean> }) => {
      log.push("content")
      if (use(broken)) {
        throw new Error("failed")
      }
      return <p>ready</p>
    }

    const Fallback = () => {
      useEffect(() => {
        log.push("fallback:start")
        return () => {
          log.push("fallback:stop")
        }
      }, [])
      return <p>failed</p>
    }

    const App = () => {
      const name = use(key)
      return keyed(name, () => (
        <ErrorBoundary fallback={<Fallback />}>
          <Content broken={name === "first" ? first : second} />
        </ErrorBoundary>
      ))
    }

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["content", "fallback:start"])

    await act(() => key.write("second"))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([
      "content",
      "fallback:start",
      "content",
      "fallback:stop",
      "fallback:start",
    ])

    await act(() => first.write(false))

    expect(log).toStrictEqual([
      "content",
      "fallback:start",
      "content",
      "fallback:stop",
      "fallback:start",
    ])

    await act(() => second.write(false))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([
      "content",
      "fallback:start",
      "content",
      "fallback:stop",
      "fallback:start",
      "content",
      "fallback:stop",
    ])
  })
})

describe("independent-roots", () => {
  it("recovers failed consumers independently when they share a signal", async () => {
    const log: Array<string> = []

    const broken = Signal(true)

    const Content = ({ label }: { label: string }) => {
      log.push(label)
      if (use(broken)) {
        throw new Error("failed")
      }
      return <p>{label}</p>
    }

    const first = render(
      <ErrorBoundary fallback={<p>first failed</p>}>
        <Content label="first" />
      </ErrorBoundary>,
    )
    const second = render(
      <ErrorBoundary fallback={<p>second failed</p>}>
        <Content label="second" />
      </ErrorBoundary>,
    )

    expect(screen.getByText("first failed")).toBeInTheDocument()
    expect(screen.getByText("second failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second"])

    const firstUpdate = first.act(() => broken.write(false))

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(screen.getByText("second failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second", "first"])

    first.unmount()
    await Promise.all([firstUpdate, second.act()])

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second", "first", "second"])
  })
})
