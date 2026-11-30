// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import { type Child, act, keyed, mount, read, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "./helpers"

const Counter = ({ label }: { label: string }) => {
  const count = useRef(() => Signal(0))

  return (
    <button type="button" onClick={() => count.write((value) => value + 1)}>
      {label}:{read(count)}
    </button>
  )
}

it("takes a props object, or no props", () => {
  const Empty = () => <span>empty</span>

  const Sum = ({ left, right, label }: { left: number; right: number; label?: string }) => (
    <span>
      {" "}
      {label ?? "sum"}:{left + right}
    </span>
  )

  const Card = ({ title, children }: { title: string; children: ReadonlyArray<Child> }) => (
    <div>
      <span>{title}</span>
      {children}
    </div>
  )

  const root = mount(
    <Card title="title ">
      <Empty />
      <Sum left={1} right={2} />
      <Sum left={3} right={4} label="total" />
    </Card>,
  )

  expect(text(root)).toBe("title empty sum:3 total:7")

  expectTypeOf(Empty).parameters.toEqualTypeOf<[]>()
  expectTypeOf(Sum).parameters.toEqualTypeOf<[{ left: number; right: number; label?: string }]>()
  expectTypeOf(Card).parameters.toEqualTypeOf<[{ title: string; children: ReadonlyArray<Child> }]>()
})

it("renders children passed to a component only when it includes them in its output", () => {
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

  const Conditional = ({ open, children }: { open: boolean; children: Child }) =>
    open ? <div>{children}</div> : null

  const App = () => {
    read(tick)

    return (
      <Conditional open={read(isOpen)}>
        <Content />
      </Conditional>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  // creating child nodes again while hidden still does not render or initialize them
  act(root, () => {
    tick.write(1)
  })
  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  act(root, () => {
    isOpen.write(true)
  })
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start"])

  act(root, () => {
    isOpen.write(false)
  })
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop"])

  act(root, () => {
    isOpen.write(true)
  })
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start"])

  root.unmount()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start", "stop"])
})

it("keeps a child's state when the parent re-renders", async () => {
  const user = userEvent.setup()
  const label = Signal("a")

  const App = () => (
    <div>
      <Counter label={read(label)} />
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0")

  await user.click(screen.getByRole("button", { name: "a:0" }))

  expect(text(root)).toBe("a:1")

  act(() => {
    label.write("b")
  })
  expect(text(root)).toBe("b:1")

  unmount()
})

it.each([
  { name: "no key", key: undefined },
  { name: "the same key", key: "shared" },
])("keeps a component's lifecycle across branches with $name", ({ key }) => {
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
    if (read(active)) {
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

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("inactive:active")
  expect(log).toStrictEqual(["init", "start"])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("active:active")
  expect(log).toStrictEqual(["init", "start"])

  root.unmount()

  expect(log).toStrictEqual(["init", "start", "stop"])
})

it.each([
  { name: "no keys", firstKey: undefined, secondKey: undefined },
  { name: "the same key", firstKey: "shared", secondKey: "shared" },
  { name: "different keys", firstKey: "first", secondKey: "second" },
])(
  "restarts the lifecycle when branches return different component functions with $name",
  ({ firstKey, secondKey }) => {
    const log: Array<string> = []

    const active = Signal(true)

    const First = () => {
      const value = useRef(() => {
        log.push("init:first")

        return "first"
      })

      useEffect(() => {
        log.push("start:first")

        return () => {
          log.push("stop:first")
        }
      }, [])

      return <div>{value}</div>
    }

    const Second = () => {
      const value = useRef(() => {
        log.push("init:second")

        return "second"
      })

      useEffect(() => {
        log.push("start:second")

        return () => {
          log.push("stop:second")
        }
      }, [])

      return <div>{value}</div>
    }

    const App = () => {
      if (read(active)) {
        return firstKey === undefined ? <First /> : keyed(firstKey, () => <First />)
      }

      return secondKey === undefined ? <Second /> : keyed(secondKey, () => <Second />)
    }

    const root = mount(<App />)

    expect(text(root)).toBe("first")
    expect(log).toStrictEqual(["init:first", "start:first"])

    act(root, () => {
      active.write(false)
    })

    expect(text(root)).toBe("second")
    expect(log).toStrictEqual([
      "init:first",
      "start:first",
      "init:second",
      "stop:first",
      "start:second",
    ])

    act(root, () => {
      active.write(true)
    })

    expect(text(root)).toBe("first")
    expect(log).toStrictEqual([
      "init:first",
      "start:first",
      "init:second",
      "stop:first",
      "start:second",
      "init:first",
      "stop:second",
      "start:first",
    ])

    root.unmount()

    expect(log).toStrictEqual([
      "init:first",
      "start:first",
      "init:second",
      "stop:first",
      "start:second",
      "init:first",
      "stop:second",
      "start:first",
      "stop:first",
    ])
  },
)

it("restarts the lifecycle when branches return the same component with different keys", () => {
  const log: Array<string> = []

  const active = Signal(true)

  const Child = ({ label }: { label: string }) => {
    const initial = useRef(() => {
      log.push(`init:${label}`)

      return label
    })

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return (
      <div>
        {label}:{initial}
      </div>
    )
  }

  const App = () => {
    if (read(active)) {
      return keyed("active", () => <Child label="active" />)
    }

    return keyed("inactive", () => <Child label="inactive" />)
  }

  const root = mount(<App />)

  expect(text(root)).toBe("active:active")
  expect(log).toStrictEqual(["init:active", "start:active"])

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("inactive:inactive")
  expect(log).toStrictEqual([
    "init:active",
    "start:active",
    "init:inactive",
    "stop:active",
    "start:inactive",
  ])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("active:active")
  expect(log).toStrictEqual([
    "init:active",
    "start:active",
    "init:inactive",
    "stop:active",
    "start:inactive",
    "init:active",
    "stop:inactive",
    "start:active",
  ])

  root.unmount()

  expect(log).toStrictEqual([
    "init:active",
    "start:active",
    "init:inactive",
    "stop:active",
    "start:inactive",
    "init:active",
    "stop:inactive",
    "start:active",
    "stop:active",
  ])
})

it("keeps unkeyed children's state at their index within the same type", async () => {
  const user = userEvent.setup()
  const labels = Signal(["a", "b"])

  const App = () => (
    <div>
      {read(labels).map((label) => (
        <Counter label={label} />
      ))}
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0b:0")

  await user.click(screen.getByRole("button", { name: "b:0" }))

  expect(text(root)).toBe("a:0b:1")

  act(() => {
    labels.write(["b", "a"])
  })
  expect(text(root)).toBe("b:0a:1")

  // removing the first item keeps the first instance and drops the second
  act(() => {
    labels.write(["a"])
  })
  expect(text(root)).toBe("a:0")

  // adding a second item creates a fresh instance at the second index
  act(() => {
    labels.write(["a", "b"])
  })
  expect(text(root)).toBe("a:0b:0")

  unmount()
})

it("keeps unkeyed children of different types when their array positions change", async () => {
  const user = userEvent.setup()
  const isReversed = Signal(false)

  const OtherCounter = ({ label }: { label: string }) => <Counter label={label} />

  const App = () => (
    <div>
      {read(isReversed)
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

  act(() => {
    isReversed.write(true)
  })
  expect(text(root)).toBe("other:2|count:1")

  act(() => {
    isReversed.write(false)
  })
  expect(text(root)).toBe("count:1|other:2")

  unmount()
})

it("keeps keyed children's state when they reorder", async () => {
  const user = userEvent.setup()
  const labels = Signal(["a", "b"])

  const App = () => (
    <div>{read(labels).map((label) => keyed(label, () => <Counter label={label} />))}</div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0b:0")

  await user.click(screen.getByRole("button", { name: "b:0" }))

  expect(text(root)).toBe("a:0b:1")

  act(() => {
    labels.write(["b", "a"])
  })
  expect(text(root)).toBe("b:1a:0")

  unmount()
})

it("keeps the components inside keyed host nodes when they reorder", async () => {
  const user = userEvent.setup()
  const labels = Signal(["a", "b"])

  const App = () => (
    <div>
      {read(labels).map((label) =>
        keyed(label, () => (
          <div>
            <Counter label={label} />
          </div>
        )),
      )}
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0b:0")

  await user.click(screen.getByRole("button", { name: "b:0" }))

  expect(text(root)).toBe("a:0b:1")

  act(() => {
    labels.write(["b", "a"])
  })
  expect(text(root)).toBe("b:1a:0")

  unmount()
})

it("remounts a child when its key changes", async () => {
  const user = userEvent.setup()
  const id = Signal(1)
  const onUnmount = vi.fn()

  const Child = () => {
    useEffect(() => onUnmount, [])

    return <Counter label="count" />
  }

  const App = () => (
    <div>
      {keyed(read(id), () => (
        <Child />
      ))}
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("count:0")
  expect(onUnmount).not.toHaveBeenCalled()

  await user.click(screen.getByRole("button", { name: "count:0" }))

  expect(text(root)).toBe("count:1")
  expect(onUnmount).not.toHaveBeenCalled()

  act(() => {
    id.write(2)
  })
  expect(text(root)).toBe("count:0")
  expect(onUnmount).toHaveBeenCalledOnce()

  unmount()
})

it("re-renders a child on its own signals without the parent", () => {
  const count = Signal(0)
  const onParentRender = vi.fn()

  const Child = () => <div>{read(count)}</div>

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

  act(root, () => {
    count.write(1)
  })
  expect(text(root)).toBe("1")
  expect(onParentRender).toHaveBeenCalledOnce()
})

it("renders a child once when the parent and the child read the same signal", () => {
  const count = Signal(0)
  const onChildRender = vi.fn()

  const Child = () => {
    onChildRender()

    return <span>{read(count)}</span>
  }

  const App = () => (
    <div>
      {read(count)}:<Child />
    </div>
  )

  const root = mount(<App />)

  expect(text(root)).toBe("0:0")
  expect(onChildRender).toHaveBeenCalledOnce()

  act(root, () => {
    count.write(1)
  })
  expect(text(root)).toBe("1:1")
  expect(onChildRender).toHaveBeenCalledTimes(2)
})
