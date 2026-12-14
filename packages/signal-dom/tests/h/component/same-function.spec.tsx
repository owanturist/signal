import { Signal } from "@owanturist/signal"
import {
  type Node,
  SuspenseBoundary,
  act,
  keyed,
  mount,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

const Counter = ({ label }: { label: string }) => {
  const count = useRef(() => Signal(0))

  return (
    <button type="button" onClick={() => count.write((value) => value + 1)}>
      {label}:{use(count)}
    </button>
  )
}

describe("props-change", () => {
  it("updates props while retaining the child's state", async () => {
    const user = userEvent.setup()
    const label = Signal("a")

    const App = () => (
      <div>
        <Counter label={use(label)} />
      </div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0")

    await user.click(screen.getByRole("button", { name: "a:0" }))

    expect(text(root)).toBe("a:1")

    await act(() => {
      label.write("b")
    })
    expect(text(root)).toBe("b:1")

    unmount()
  })

  it("skips a prop-free child until its own signal changes", async () => {
    const log: Array<number> = []

    const parentCount = Signal(0)
    const childCount = Signal(0)

    const Child = () => {
      const count = use(childCount)
      log.push(count)
      return <span>{count}</span>
    }

    const App = () => (
      <div role="status">
        {use(parentCount)}:<Child />
      </div>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual([0])
    expect(screen.getByRole("status")).toHaveTextContent("0:0")

    await act(() => parentCount.write(1))

    expect(log).toStrictEqual([0])
    expect(screen.getByRole("status")).toHaveTextContent("1:0")

    await act(() => childCount.write(2))

    expect(log).toStrictEqual([0, 2])
    expect(screen.getByRole("status")).toHaveTextContent("1:2")
  })

  it("renders when children are supplied or removed", async () => {
    const log: Array<string> = []

    const active = Signal(false)

    const Child = ({ children }: { children?: Node }) => {
      log.push("render:child")
      return <p>{children ?? "empty"}</p>
    }

    const App = () => {
      log.push("render:app")
      return <Child>{use(active) ? "supplied" : undefined}</Child>
    }

    const { act } = render(<App />)
    const paragraph = screen.getByRole("paragraph")

    expect(paragraph).toHaveTextContent("empty")
    expect(log).toStrictEqual(["render:app", "render:child"])

    await act(() => active.write(true))

    expect(paragraph).toHaveTextContent("supplied")
    expect(log).toStrictEqual(["render:app", "render:child", "render:app", "render:child"])

    await act(() => active.write(false))

    expect(paragraph).toHaveTextContent("empty")
    expect(log).toStrictEqual([
      "render:app",
      "render:child",
      "render:app",
      "render:child",
      "render:app",
      "render:child",
    ])
  })
})

describe("branch-change", () => {
  it.each([
    { name: "no key", key: undefined },
    { name: "the same key", key: "shared" },
  ])("retains initialization and effects with $name", async ({ key }) => {
    const log: Array<string> = []

    const active = Signal(true)

    const Child = ({ label }: { label: string }) => {
      const initial = useRef(() => {
        log.push("init")

        return label
      })

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return (
        <div>
          {label}:{initial}
        </div>
      )
    }

    const App = () => {
      if (use(active)) {
        return key === undefined ? (
          <Child label="active" />
        ) : (
          keyed(key, () => <Child label="active" />)
        )
      }

      return key === undefined ? (
        <Child label="inactive" />
      ) : (
        keyed(key, () => <Child label="inactive" />)
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("active:active")
    expect(log).toStrictEqual(["init", "start"])

    await act(root, () => {
      active.write(false)
    })

    expect(text(root)).toBe("inactive:active")
    expect(log).toStrictEqual(["init", "start"])

    await act(root, () => {
      active.write(true)
    })

    expect(text(root)).toBe("active:active")
    expect(log).toStrictEqual(["init", "start"])

    root.unmount()
  })
})

describe("reorder", () => {
  it("keeps unkeyed children's state at their index within the same type", async () => {
    const user = userEvent.setup()
    const labels = Signal(["a", "b"])

    const App = () => (
      <div>
        {use(labels).map((label) => (
          // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Exercise component state at unkeyed positions.
          <Counter label={label} />
        ))}
      </div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))

    expect(text(root)).toBe("a:0b:1")

    await act(() => {
      labels.write(["b", "a"])
    })
    expect(text(root)).toBe("b:0a:1")

    unmount()
  })

  it("keeps unkeyed children of different types when their array positions change", async () => {
    const user = userEvent.setup()
    const isReversed = Signal(false)

    const OtherCounter = ({ label }: { label: string }) => <Counter label={label} />

    const App = () => (
      <div>
        {use(isReversed)
          ? [<OtherCounter label="other" />, "|", <Counter label="count" />]
          : [<Counter label="count" />, "|", <OtherCounter label="other" />]}
      </div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("count:0|other:0")

    await user.click(screen.getByRole("button", { name: "count:0" }))

    expect(text(root)).toBe("count:1|other:0")

    await user.click(screen.getByRole("button", { name: "other:0" }))

    expect(text(root)).toBe("count:1|other:1")

    await user.click(screen.getByRole("button", { name: "other:1" }))

    expect(text(root)).toBe("count:1|other:2")

    await act(() => {
      isReversed.write(true)
    })
    expect(text(root)).toBe("other:2|count:1")

    await act(() => {
      isReversed.write(false)
    })
    expect(text(root)).toBe("count:1|other:2")

    unmount()
  })
})

describe("removal", () => {
  it("skips hidden children, cleans up removed children, and initializes them on reveal", async () => {
    const log: Array<string> = []

    const isOpen = Signal(false)
    const tick = Signal(0)

    const Content = () => {
      log.push("render")

      const label = useRef(() => {
        log.push("init")

        return "child"
      })

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <span>{label}</span>
    }

    const Conditional = ({ open, children }: { open: boolean; children: Node }) =>
      open ? <div>{children}</div> : null

    const App = () => {
      use(tick)

      return (
        <Conditional open={use(isOpen)}>
          <Content />
        </Conditional>
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("")
    expect(log).toStrictEqual([])

    // creating child nodes again while hidden still does not render or initialize them
    await act(root, () => {
      tick.write(1)
    })
    expect(text(root)).toBe("")
    expect(log).toStrictEqual([])

    await act(root, () => {
      isOpen.write(true)
    })
    expect(text(root)).toBe("child")
    expect(log).toStrictEqual(["render", "init", "start"])

    await act(root, () => {
      isOpen.write(false)
    })
    expect(text(root)).toBe("")
    expect(log).toStrictEqual(["render", "init", "start", "stop"])

    await act(root, () => {
      isOpen.write(true)
    })
    expect(text(root)).toBe("child")
    expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start"])

    root.unmount()
    expect(text(root)).toBe("")
    expect(log).toStrictEqual([
      "render",
      "init",
      "start",
      "stop",
      "render",
      "init",
      "start",
      "stop",
    ])
  })

  it("retains surviving unkeyed positions and initializes readded positions afresh", async () => {
    const user = userEvent.setup()
    const labels = Signal(["b", "a"])

    const Counter = ({ label }: { label: string }) => {
      const count = useRef(() => Signal(0))

      return (
        <button type="button" onClick={() => count.write((value) => value + 1)}>
          {label}:{use(count)}
        </button>
      )
    }

    const App = () => (
      <div>
        {use(labels).map((label) => (
          // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Exercise component state at unkeyed positions.
          <Counter label={label} />
        ))}
      </div>
    )

    const { act, container } = render(<App />)

    expect(container).toHaveTextContent("b:0a:0")

    await user.click(screen.getByRole("button", { name: "a:0" }))

    expect(container).toHaveTextContent("b:0a:1")

    await act(() => {
      labels.write(["a"])
    })

    expect(container).toHaveTextContent("a:0")

    await act(() => {
      labels.write(["a", "b"])
    })

    expect(container).toHaveTextContent("a:0b:0")
  })
})

describe("tracking-owner", () => {
  it("updates the child without rendering the parent", async () => {
    const count = Signal(0)
    const onParentRender = vi.fn()

    const Child = () => <div>{use(count)}</div>

    const App = () => {
      onParentRender()

      return (
        <div>
          <Child />
        </div>
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("0")
    expect(onParentRender).toHaveBeenCalledOnce()

    await act(root, () => {
      count.write(1)
    })
    expect(text(root)).toBe("1")
    expect(onParentRender).toHaveBeenCalledOnce()
  })

  it("renders the child once when both parent and child read the changed signal", async () => {
    const count = Signal(0)
    const onChildRender = vi.fn()

    const Child = () => {
      onChildRender()

      return <span>{use(count)}</span>
    }

    const App = () => (
      <div>
        {use(count)}:<Child />
      </div>
    )

    const root = mount(<App />)

    expect(text(root)).toBe("0:0")
    expect(onChildRender).toHaveBeenCalledOnce()

    await act(root, () => {
      count.write(1)
    })
    expect(text(root)).toBe("1:1")
    expect(onChildRender).toHaveBeenCalledTimes(2)
  })

  it("skips a parent-only render and preserves child updates routed through Suspense", async () => {
    const log: Array<number> = []

    const parentCount = Signal(0)
    const childCount = Signal(0)

    const Child = () => {
      const value = use(childCount)
      log.push(value)
      return <span>{value}</span>
    }

    const App = () => (
      <div role="status">
        {use(parentCount)}:
        <SuspenseBoundary fallback="loading">
          <Child />
        </SuspenseBoundary>
      </div>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual([0])
    expect(screen.getByRole("status")).toHaveTextContent("0:0")

    await act(() => parentCount.write(1))

    expect(log).toStrictEqual([0])
    expect(screen.getByRole("status")).toHaveTextContent("1:0")

    await act(() => childCount.write(2))

    expect(log).toStrictEqual([0, 2])
    expect(screen.getByRole("status")).toHaveTextContent("1:2")
  })
})
