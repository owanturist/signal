// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import {
  type Child,
  Suspense,
  SuspenseBoundary,
  act,
  mount,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { type Deferred, deferred, render, text } from "./helpers"

it("exports SuspenseBoundary under the Suspense alias", () => {
  expect(Suspense).toBe(SuspenseBoundary)
})

it("waits for all pending siblings before committing their DOM, refs, and effects", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const first = deferred<string>()
  const second = deferred<string>()
  const firstRef = Signal<Element | null>(null)
  const secondRef = Signal<Element | null>(null)

  const Content = ({
    promise,
    element,
  }: {
    promise: Promise<string>
    element: typeof firstRef
  }) => {
    const label = use(promise)

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <p ref={element}>{label}</p>
  }

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content promise={first.promise} element={firstRef} />
      <Content promise={second.promise} element={secondRef} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(screen.queryByText("second")).not.toBeInTheDocument()
  expect(firstRef.read(monitor)).toBeNull()
  expect(secondRef.read(monitor)).toBeNull()
  expect(log).toStrictEqual([])

  await act(async () => {
    first.resolve("first")
    await first.promise
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(screen.queryByText("second")).not.toBeInTheDocument()
  expect(firstRef.read(monitor)).toBeNull()
  expect(secondRef.read(monitor)).toBeNull()
  expect(log).toStrictEqual([])

  await act(async () => {
    second.resolve("second")
    await second.promise
  })

  expect(screen.queryByText("loading")).not.toBeInTheDocument()
  expect(firstRef.read(monitor)).toBe(screen.getByText("first"))
  expect(secondRef.read(monitor)).toBe(screen.getByText("second"))
  expect(log).toStrictEqual(["start:first", "start:second"])

  unmount()

  expect(firstRef.read(monitor)).toBeNull()
  expect(secondRef.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["start:first", "start:second", "stop:first", "stop:second"])
})

it("discards uncommitted refs and effects before retrying an initial mount", async () => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = () => {
    useRef(() => {
      log.push("init")

      return {}
    })
    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <p>{use(value.promise)}</p>
  }

  const { act, unmount } = render(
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

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["init", "init", "start"])

  unmount()

  expect(log).toStrictEqual(["init", "init", "start", "stop"])
})

it("retains committed DOM, refs, and hooks while suspended and keeps committed effect closures", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const first = deferred<string>()
  const second = deferred<string>()
  const promise = Signal(first.promise)
  const label = Signal("first")
  const effectTick = Signal(0)
  const element = Signal<Element | null>(null)

  const Content = () => {
    const count = useRef(() => {
      log.push("init")

      return Signal(0)
    })
    const name = use(label)

    useEffect(() => {
      log.push(`effect:${name}:${use(effectTick)}`)
    }, [name])

    const value = use(use(promise))

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return (
      <button ref={element} type="button" onClick={() => count.write((value) => value + 1)}>
        {value}:{use(count)}
      </button>
    )
  }

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["init"])

  await act(async () => {
    first.resolve("first")
    await first.promise
  })

  const button = screen.getByRole("button", { name: "first:0" })

  expect(element.read(monitor)).toBe(button)
  expect(log).toStrictEqual(["init", "init", "effect:first:0", "start"])

  await user.click(button)

  expect(screen.getByRole("button", { name: "first:1" })).toBe(button)

  act(() => {
    promise.write(second.promise)
    label.write("second")
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(button).not.toBeInTheDocument()
  expect(button).toHaveTextContent("first:1")
  expect(element.read(monitor)).toBe(button)
  expect(log).toStrictEqual(["init", "init", "effect:first:0", "start"])

  act(() => {
    effectTick.write(1)
  })

  expect(log).toStrictEqual(["init", "init", "effect:first:0", "start", "effect:first:1"])

  await act(async () => {
    second.resolve("second")
    await second.promise
  })

  expect(screen.getByRole("button", { name: "second:1" })).toBe(button)
  expect(element.read(monitor)).toBe(button)
  expect(log).toStrictEqual([
    "init",
    "init",
    "effect:first:0",
    "start",
    "effect:first:1",
    "effect:second:1",
  ])

  unmount()

  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([
    "init",
    "init",
    "effect:first:0",
    "start",
    "effect:first:1",
    "effect:second:1",
    "stop",
  ])
})

it("does not commit an earlier sibling's DOM changes when a later sibling suspends", async () => {
  const value = deferred<string>()
  const pending = deferred<string>()
  const promise = Signal(value.promise)
  const label = Signal("first")

  const Sibling = () => <p>{use(label)}</p>

  const Content = () => <p>{use(use(promise))}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Sibling />
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()

  await act(async () => {
    value.resolve("ready")
    await value.promise
  })

  const sibling = screen.getByText("first")

  expect(screen.getByText("ready")).toBeInTheDocument()

  act(() => {
    label.write("second")
    promise.write(pending.promise)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(sibling).toHaveTextContent("first")

  await act(async () => {
    pending.resolve("next")
    await pending.promise
  })

  expect(screen.getByText("second")).toBe(sibling)
  expect(screen.getByText("next")).toBeInTheDocument()
})

it("reveals nested boundaries independently", async () => {
  const outer = deferred<string>()
  const inner = deferred<string>()

  const Content = ({ promise }: { promise: Promise<string> }) => <p>{use(promise)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>outer loading</p>}>
      <Content promise={outer.promise} />
      <SuspenseBoundary fallback={<p>inner loading</p>}>
        <Content promise={inner.promise} />
      </SuspenseBoundary>
    </SuspenseBoundary>,
  )

  expect(screen.getByText("outer loading")).toBeInTheDocument()
  expect(screen.queryByText("inner loading")).not.toBeInTheDocument()

  await act(async () => {
    outer.resolve("outer ready")
    await outer.promise
  })

  expect(screen.getByText("outer ready")).toBeInTheDocument()
  expect(screen.getByText("inner loading")).toBeInTheDocument()

  await act(async () => {
    inner.resolve("inner ready")
    await inner.promise
  })

  expect(screen.getByText("outer ready")).toBeInTheDocument()
  expect(screen.getByText("inner ready")).toBeInTheDocument()
})

it("tracks signal reads from suspended attempts so a different promise can replace them", async () => {
  const log: Array<string> = []

  const first = deferred<string>()
  const second = deferred<string>()
  const promise = Signal(first.promise)

  const Content = () => {
    log.push("render")

    return <p>{use(use(promise))}</p>
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["render"])

  act(() => {
    promise.write(second.promise)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", "render"])

  await act(async () => {
    first.resolve("stale")
    await first.promise
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", "render"])

  await act(async () => {
    second.resolve("current")
    await second.promise
  })

  expect(screen.getByText("current")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", "render", "render"])
})

it.each([
  {
    source: "props",
    selectProp: (selected: Signal<"ready" | "pending">) => use(selected),
    selectKey: (id: "ready" | "pending") => id,
  },
  {
    source: "signal",
    selectProp: () => "ready" as const,
    selectKey: (_id: "ready" | "pending", selected: Signal<"ready" | "pending">) => use(selected),
  },
])(
  "switches from ready to pending and back to a cached result when $source change",
  async ({ selectProp, selectKey }) => {
    const log: Array<string> = []

    const ready = deferred<string>()
    const pending = deferred<string>()
    const cache = { ready: ready.promise, pending: pending.promise }
    const selected = Signal<keyof typeof cache>("ready")

    const Content = ({ id }: { id: keyof typeof cache }) => {
      const key = selectKey(id, selected)

      log.push(key)

      return <p>{use(cache[key])}</p>
    }

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content id={selectProp(selected)} />
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready"])

    await act(async () => {
      ready.resolve("cached result")
      await ready.promise
    })

    const content = screen.getByText("cached result")

    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["ready", "ready"])

    act(() => {
      selected.write("pending")
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(content).not.toBeInTheDocument()
    expect(log).toStrictEqual(["ready", "ready", "pending"])

    act(() => {
      selected.write("ready")
    })

    expect(screen.getByText("cached result")).toBe(content)
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["ready", "ready", "pending", "ready"])

    await act(async () => {
      pending.resolve("stale result")
      await pending.promise
    })

    expect(screen.getByText("cached result")).toBe(content)
    expect(screen.queryByText("stale result")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["ready", "ready", "pending", "ready"])
  },
)

it.each([
  {
    source: "props",
    selectProp: (selected: Signal<"ready" | "pending">) => use(selected),
    selectKey: (id: "ready" | "pending") => id,
  },
  {
    source: "signal",
    selectProp: () => "pending" as const,
    selectKey: (_id: "ready" | "pending", selected: Signal<"ready" | "pending">) => use(selected),
  },
])(
  "replaces an initially suspended promise with an externally fulfilled result when $source change",
  async ({ selectProp, selectKey }) => {
    const log: Array<string> = []

    const ready = Object.freeze(
      Object.assign(Promise.resolve("cached result"), {
        status: "fulfilled",
        value: "cached result",
      }),
    )
    const pending = deferred<string>()
    const cache = { ready, pending: pending.promise }
    const selected = Signal<keyof typeof cache>("pending")

    const Content = ({ id }: { id: keyof typeof cache }) => {
      const key = selectKey(id, selected)

      log.push(key)

      return <p>{use(cache[key])}</p>
    }

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content id={selectProp(selected)} />
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["pending"])

    act(() => {
      selected.write("ready")
    })

    expect(screen.getByText("cached result")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["pending", "ready"])

    await act(async () => {
      pending.reject(new Error("stale rejection"))
      await pending.promise.catch(() => undefined)
    })

    expect(screen.getByText("cached result")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["pending", "ready"])
  },
)

it("retries suspended signal children when their value changes and ignores stale settlement", async () => {
  const value = deferred<string>()

  const Pending = () => <p>{use(value.promise)}</p>

  const source = Signal<Child>(<Pending />)

  const { act } = render(<SuspenseBoundary fallback={<p>loading</p>}>{source}</SuspenseBoundary>)

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(screen.queryByText("cached")).not.toBeInTheDocument()

  act(() => {
    source.write(<p>cached</p>)
  })

  expect(screen.getByText("cached")).toBeInTheDocument()
  expect(screen.queryByText("loading")).not.toBeInTheDocument()

  await act(async () => {
    value.resolve("stale")
    await value.promise
  })

  expect(screen.getByText("cached")).toBeInTheDocument()
  expect(screen.queryByText("stale")).not.toBeInTheDocument()
})

it.each([
  {
    outcome: "resolves",
    settle: (value: Deferred<string>) => value.resolve("late"),
  },
  {
    outcome: "rejects",
    settle: (value: Deferred<string>) => value.reject(new Error("late")),
  },
])("ignores a promise that $outcome after unmount", async ({ settle }) => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = () => {
    log.push("render")

    return <p>{use(value.promise)}</p>
  }

  const { act, container, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["render"])

  unmount()

  expect(container).toBeEmptyDOMElement()

  await act(async () => {
    settle(value)
    await value.promise.catch(() => undefined)
  })

  expect(container).toBeEmptyDOMElement()
  expect(log).toStrictEqual(["render"])
})

it("supports headless snapshots", async () => {
  const value = deferred<string>()

  const Content = () => <p>{use(value.promise)}</p>

  const root = mount(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(text(root)).toBe("loading")

  await act(root, async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(text(root)).toBe("ready")

  root.unmount()
})

it("requires a suspense boundary for a pending promise", () => {
  const value = deferred<string>()

  const Content = () => <p>{use(value.promise)}</p>

  expect(() => mount(<Content />)).toThrow("A component suspended without a SuspenseBoundary.")
})

it("applies conditional hook cleanup only when a retry commits", async () => {
  const log: Array<string> = []

  const first = deferred<string>()
  const second = deferred<string>()
  const promise = Signal(first.promise)
  const active = Signal(true)

  const Content = () => {
    const value = use(use(promise))

    if (use(active)) {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])
    }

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
    first.resolve("first")
    await first.promise
  })

  expect(screen.getByText("first")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  act(() => {
    promise.write(second.promise)
    active.write(false)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  await act(async () => {
    second.resolve("second")
    await second.promise
  })

  expect(screen.getByText("second")).toBeInTheDocument()
  expect(log).toStrictEqual(["start", "stop"])
})

it("cleans up retained content and its fallback when unmounted while suspended", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const first = deferred<string>()
  const second = deferred<string>()
  const promise = Signal(first.promise)
  const element = Signal<Element | null>(null)

  const Content = () => {
    const value = use(use(promise))

    useEffect(() => {
      log.push("start:content")

      return () => {
        log.push("stop:content")
      }
    }, [])

    return <p ref={element}>{value}</p>
  }

  const Fallback = () => {
    useEffect(() => {
      log.push("start:fallback")

      return () => {
        log.push("stop:fallback")
      }
    }, [])

    return <p>loading</p>
  }

  const { act, container, unmount } = render(
    <SuspenseBoundary fallback={<Fallback />}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["start:fallback"])

  await act(async () => {
    first.resolve("ready")
    await first.promise
  })

  const content = screen.getByText("ready")

  expect(element.read(monitor)).toBe(content)
  expect(log).toStrictEqual(["start:fallback", "stop:fallback", "start:content"])

  act(() => {
    promise.write(second.promise)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(content).not.toBeInTheDocument()
  expect(element.read(monitor)).toBe(content)
  expect(log).toStrictEqual(["start:fallback", "stop:fallback", "start:content", "start:fallback"])

  unmount()

  expect(container).toBeEmptyDOMElement()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([
    "start:fallback",
    "stop:fallback",
    "start:content",
    "start:fallback",
    "stop:fallback",
    "stop:content",
  ])
})

it("lets an enclosing boundary handle a suspending fallback", async () => {
  const content = deferred<string>()
  const fallback = deferred<string>()

  const Content = ({ promise }: { promise: Promise<string> }) => <p>{use(promise)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>outer loading</p>}>
      <SuspenseBoundary fallback={<Content promise={fallback.promise} />}>
        <Content promise={content.promise} />
      </SuspenseBoundary>
    </SuspenseBoundary>,
  )

  expect(screen.getByText("outer loading")).toBeInTheDocument()

  await act(async () => {
    fallback.resolve("inner loading")
    await fallback.promise
  })

  expect(screen.getByText("inner loading")).toBeInTheDocument()

  await act(async () => {
    content.resolve("ready")
    await content.promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
})

it("shares a promise across roots without coupling their lifecycles", async () => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = ({ label }: { label: string }) => {
    const resolved = use(value.promise)

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <p>{resolved}</p>
  }

  const first = render(
    <SuspenseBoundary fallback={<p>first loading</p>}>
      <Content label="first" />
    </SuspenseBoundary>,
  )

  const second = render(
    <SuspenseBoundary fallback={<p>second loading</p>}>
      <Content label="second" />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("first loading")).toBeInTheDocument()
  expect(screen.getByText("second loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  first.unmount()

  await second.act(async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(first.container).toBeEmptyDOMElement()
  expect(within(second.container).getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["start:second"])

  second.unmount()

  expect(log).toStrictEqual(["start:second", "stop:second"])
})
