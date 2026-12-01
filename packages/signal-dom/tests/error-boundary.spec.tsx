// @vitest-environment happy-dom

import { type ReadableSignal, Signal } from "@owanturist/signal"
import { type Child, ErrorBoundary, SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "./helpers"

it("catches descendant render errors without committing siblings", ({ monitor }) => {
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

it("lets callers recover on the promise before reading it", async () => {
  const value = deferred<string>()
  const recovered = value.promise.catch(() => "recovered")

  const Content = () => <p>{use(recovered)}</p>

  const { act } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>
    </ErrorBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()

  await act(async () => {
    value.reject(new Error("request failed"))
    await recovered
  })

  expect(screen.getByText("recovered")).toBeInTheDocument()
  expect(screen.queryByText("failed")).not.toBeInTheDocument()
})

it("retries failed content when its parent supplies changed props", () => {
  const log: Array<string> = []

  const version = Signal(0)

  const Content = ({ value }: { value: number }) => {
    log.push(`render:${value}`)

    if (value === 0) {
      throw new Error("failed")
    }

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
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

  const { act, unmount } = render(<App />)

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0"])

  act(() => {
    version.write(1)
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0", "render:1", "start"])

  unmount()

  expect(log).toStrictEqual(["render:0", "render:1", "start", "stop"])
})

it.each([
  { source: "props", suspense: "inside" },
  { source: "signal", suspense: "inside" },
  { source: "props", suspense: "outside" },
  { source: "signal", suspense: "outside" },
])(
  "recovers from a rejected promise to pending, another error, and a fulfilled result through $source with the suspense boundary $suspense",
  async ({ source, suspense }) => {
    const log: Array<string> = []

    const failure = new Error("user missing")
    const missing = Object.assign(Promise.reject<string>(failure), {
      status: "rejected",
      reason: failure,
    })
    const pending = deferred<string>()
    const ready = Object.assign(Promise.resolve("Alice"), {
      status: "fulfilled",
      value: "Alice",
    })
    const cache = { missing, pending: pending.promise, ready }
    const selected = Signal<keyof typeof cache>("missing")

    missing.catch(() => undefined)

    const Content = ({ id }: { id: keyof typeof cache }) => {
      const key = source === "props" ? id : use(selected)

      log.push(key)

      return <h1>{use(cache[key])}</h1>
    }

    const App = () => {
      const content = <Content id={source === "props" ? use(selected) : "missing"} />

      return suspense === "inside" ? (
        <ErrorBoundary fallback={<p>failed</p>}>
          <SuspenseBoundary fallback={<p>loading</p>}>{content}</SuspenseBoundary>
        </ErrorBoundary>
      ) : (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <ErrorBoundary fallback={<p>failed</p>}>{content}</ErrorBoundary>
        </SuspenseBoundary>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["missing"])

    act(() => {
      selected.write("pending")
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["missing", "pending"])

    await act(async () => {
      pending.reject(new Error("user deleted"))
      await pending.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["missing", "pending", "pending"])

    act(() => {
      selected.write("missing")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["missing", "pending", "pending", "missing"])

    act(() => {
      selected.write("ready")
    })

    expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["missing", "pending", "pending", "missing", "ready"])
  },
)

it("clears the fallback when failed children are removed or replaced", () => {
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

  act(() => {
    mode.write("empty")
  })

  expect(container).toBeEmptyDOMElement()
  expect(log).toStrictEqual(["render", "start:fallback", "stop:fallback"])

  act(() => {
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

  act(() => {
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

it("keeps failed-render dependencies through fallback updates and starts effects only on recovery", () => {
  const log: Array<string> = []

  const name = Signal("")
  const label = Signal("failed")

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

  const Fallback = () => <p>{use(label)}</p>

  const { act, unmount } = render(
    <ErrorBoundary fallback={<Fallback />}>
      <Content />
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:"])

  act(() => {
    label.write("enter a name")
  })

  expect(screen.getByText("enter a name")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:"])

  act(() => {
    name.write("Alice")
  })

  expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
  expect(screen.queryByText("enter a name")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["render:", "render:Alice", "start"])

  act(() => {
    name.write("")
  })

  expect(screen.getByText("enter a name")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:", "render:Alice", "start", "render:", "stop"])

  act(() => {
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

  unmount()

  expect(log).toStrictEqual([
    "render:",
    "render:Alice",
    "start",
    "render:",
    "stop",
    "render:Bob",
    "start",
    "stop",
  ])

  act(() => {
    name.write("Carol")
  })

  expect(log).toStrictEqual([
    "render:",
    "render:Alice",
    "start",
    "render:",
    "stop",
    "render:Bob",
    "start",
    "stop",
  ])
})

it("recovers from a signal child's read error when its dependency changes", () => {
  const value = Signal("ready")
  const source: ReadableSignal<Child> = {
    read(monitor) {
      const current = value.read(monitor)

      if (current === "broken") {
        throw new Error("read failed")
      }

      return <p>{current}</p>
    },
  }

  const { act } = render(<ErrorBoundary fallback={<p>failed</p>}>{source}</ErrorBoundary>)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(screen.queryByText("failed")).not.toBeInTheDocument()

  act(() => {
    value.write("broken")
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(screen.queryByText("ready")).not.toBeInTheDocument()

  act(() => {
    value.write("recovered")
  })

  expect(screen.getByText("recovered")).toBeInTheDocument()
  expect(screen.queryByText("failed")).not.toBeInTheDocument()
})

it("replaces failed-render dependencies when a retry fails through a different branch", () => {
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

  act(() => {
    branch.write("second")
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["first:", "second:"])

  act(() => {
    first.write("Alice")
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["first:", "second:"])

  act(() => {
    second.write("Bob")
  })

  expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
  expect(log).toStrictEqual(["first:", "second:", "second:Bob"])
})

it("retains failed dependencies when a fallback error reaches an enclosing boundary", () => {
  const log: Array<string> = []

  const name = Signal("")

  const Content = () => {
    const value = use(name)

    log.push(`render:${value}`)

    if (value === "") {
      throw new Error("name required")
    }

    return <h1>{value}</h1>
  }

  const Fallback = () => {
    throw new Error("fallback failed")
  }

  const { act } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <ErrorBoundary fallback={<Fallback />}>
        <Content />
      </ErrorBoundary>
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:"])

  act(() => {
    name.write("Alice")
  })

  expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
  expect(log).toStrictEqual(["render:", "render:Alice"])
})

it("catches errors from a scheduled descendant render and cleans up committed effects", () => {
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

  act(() => {
    broken.write(true)
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["start", "stop"])
})

it("catches errors from the initial effect execution", () => {
  const log: Array<string> = []

  const Content = () => {
    useEffect(() => {
      log.push("effect")

      throw new Error("effect failed")
    }, [])

    return <p>ready</p>
  }

  const { act } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <Content />
    </ErrorBoundary>,
  )

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect"])

  act(() => undefined)

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect"])
})

it("catches errors when an effect re-runs", () => {
  const log: Array<string> = []

  const tick = Signal(0)

  const Content = () => {
    useEffect(() => {
      const value = use(tick)

      log.push(`effect:${value}`)

      if (value > 0) {
        throw new Error("effect failed")
      }

      return () => {
        log.push("cleanup")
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
  expect(log).toStrictEqual(["effect:0"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect:0", "cleanup", "effect:1"])
})

it("catches errors from effect cleanup", () => {
  const log: Array<string> = []

  const tick = Signal(0)

  const Content = () => {
    useEffect(() => {
      const value = use(tick)

      log.push(`effect:${value}`)

      return () => {
        log.push("cleanup")

        throw new Error("cleanup failed")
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
  expect(log).toStrictEqual(["effect:0"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect:0", "cleanup"])
})

it("routes errors in a suspense boundary fallback to an enclosing error boundary", () => {
  const value = deferred<string>()

  const Content = () => <p>{use(value.promise)}</p>

  const BrokenFallback = () => {
    throw new Error("fallback failed")
  }

  render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <SuspenseBoundary fallback={<BrokenFallback />}>
        <Content />
      </SuspenseBoundary>
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
})

it("allows an error fallback to suspend in an enclosing suspense boundary", async () => {
  const value = deferred<string>()

  const Broken = () => {
    throw new Error("failed")
  }

  const Fallback = () => <p>{use(value.promise)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading fallback</p>}>
      <ErrorBoundary fallback={<Fallback />}>
        <Broken />
      </ErrorBoundary>
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading fallback")).toBeInTheDocument()

  await act(async () => {
    value.resolve("error message")
    await value.promise
  })

  expect(screen.getByText("error message")).toBeInTheDocument()
})

it("catches DOM commit errors and discards queued ref assignments and effects", ({ monitor }) => {
  const log: Array<string> = []

  const element = Signal<Element | null>(null)

  const Content = () => {
    useEffect(() => {
      log.push("start")
    }, [])

    return (
      <div>
        <p ref={element}>ready</p>
        <button type="button" onClick="invalid">
          broken
        </button>
      </div>
    )
  }

  render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <Content />
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([])
})

it("cleans up committed hooks if a later sibling fails during DOM commit", () => {
  const log: Array<string> = []

  const broken = Signal(false)

  const Content = ({ active }: { active: boolean }) => {
    if (active) {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])
    }

    return <p>ready</p>
  }

  const App = () => {
    const failing = use(broken)

    return (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content active={!failing} />
        <button type="button" onClick={failing ? "invalid" : () => undefined}>
          action
        </button>
      </ErrorBoundary>
    )
  }

  const { act } = render(<App />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  act(() => {
    broken.write(true)
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["start", "stop"])
})

it("tracks reads in a fallback component without retrying failed content through an enclosing boundary", () => {
  const log: Array<string> = []

  const label = Signal("failed")

  const Fallback = () => <p>{use(label)}</p>

  const Broken = () => {
    log.push("render")

    throw new Error("failed")
  }

  const App = () => (
    <ErrorBoundary fallback={<Fallback />}>
      <section>
        <Broken />
      </section>
    </ErrorBoundary>
  )

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <App />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["render"])

  act(() => {
    label.write("try again later")
  })

  expect(screen.getByText("try again later")).toBeInTheDocument()
  expect(log).toStrictEqual(["render"])
})

it("catches errors while updating a signal-bound DOM property", () => {
  const log: Array<string> = []

  const title = Signal<unknown>("ready")

  const Content = () => {
    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return (
      <button type="button" title={title}>
        action
      </button>
    )
  }

  const { act } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <Content />
    </ErrorBoundary>,
  )

  expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "ready")
  expect(log).toStrictEqual(["start"])

  act(() => {
    title.write({
      toString() {
        throw new Error("property failed")
      },
    })
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["start", "stop"])
})

it.each([
  { kind: "signal", create: (write: (value: Element | null) => void) => ({ write }) },
  { kind: "callback", create: (write: (value: Element | null) => void) => write },
])("catches errors from queued DOM $kind ref assignments", ({ create }) => {
  const log: Array<string> = []

  const failure = new Error("ref failed")
  const element = create((value) => {
    if (value !== null) {
      throw failure
    }
  })

  const Fallback = () => {
    log.push("fallback")

    return <p>failed</p>
  }

  const { act } = render(
    <ErrorBoundary fallback={<Fallback />}>
      <p ref={element}>ready</p>
    </ErrorBoundary>,
  )

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  act(() => undefined)

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["fallback"])
})

it.each([
  { kind: "signal", create: (write: (value: Element | null) => void) => ({ write }) },
  { kind: "callback", create: (write: (value: Element | null) => void) => write },
])("catches errors when a DOM $kind ref is detached", ({ create }) => {
  const log: Array<Element | null> = []

  const active = Signal(true)
  const ref = create((element) => {
    log.push(element)

    if (element === null) {
      throw new Error("detach failed")
    }
  })

  const Content = () => use(active) && <p ref={ref}>ready</p>

  const { act } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <Content />
    </ErrorBoundary>,
  )

  const element = screen.getByText("ready")

  expect(screen.queryByText("failed")).not.toBeInTheDocument()
  expect(log).toStrictEqual([element])

  act(() => {
    active.write(false)
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual([element, null])
})
