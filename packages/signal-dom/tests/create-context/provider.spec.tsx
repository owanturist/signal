import { Signal } from "@owanturist/signal"
import { type Node, createContext, h, keyed, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("construction", () => {
  it("defers descendants when constructed through JSX or h", () => {
    const log: Array<string> = []

    const Value = createContext<string>()

    const Content = () => {
      log.push(use(Value))
      return null
    }

    const first = (
      <Value value="jsx">
        <Content />
      </Value>
    )
    const second = h(Value, { value: "factory", children: <Content /> })

    expect(log).toStrictEqual([])

    render([first, second])

    expect(log).toStrictEqual(["jsx", "factory"])
  })
})

describe("children", () => {
  it("inherits other contexts through native elements, fragments, and signal children", () => {
    const Theme = createContext("default")
    const Language = createContext("en")

    const Content = () => (
      <p>
        {use(Theme)}:{use(Language)}
      </p>
    )

    const children = Signal<Node>(
      <>
        <Content />
        <span>suffix</span>
      </>,
    )

    render(
      <Theme value="outer">
        <Language value="fr">
          <section aria-label="Outer">{children}</section>
          <Theme value="inner">
            <Content />
          </Theme>
        </Language>
      </Theme>,
    )

    expect(screen.getByRole("region", { name: "Outer" })).toHaveTextContent("outer:fr")
    expect(screen.getByText("inner:fr")).toBeInTheDocument()
  })

  it.each([
    { name: "function", value: () => "unchanged" },
    { name: "signal", value: Signal(1) },
    { name: "promise", value: Promise.resolve("ready") },
    { name: "object", value: { label: "ready" } },
    { name: "undefined", value: undefined },
  ])("preserves a $name as both fallback and provided value", ({ value }) => {
    const log: Array<unknown> = []

    const Value = createContext<unknown>(value)

    const Content = () => {
      log.push(use(Value))
      return null
    }

    render(
      <>
        <Content />
        <Value value={value}>
          <Content />
        </Value>
      </>,
    )

    expect(log).toStrictEqual([value, value])
    expect(log[0]).toBe(value)
    expect(log[1]).toBe(value)
  })
})

describe("identity", () => {
  it("keeps separate instances of one context definition independent", () => {
    const Value = createContext<string>()

    const Content = () => <p>{use(Value)}</p>

    render(
      <>
        <Value value="first">
          <Content />
        </Value>
        <Value value="second">
          <Content />
        </Value>
      </>,
    )

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()
  })
})

describe("props-change", () => {
  it("notifies effects only when the supplied value changes", async () => {
    const log: Array<string> = []

    const Value = createContext<{ label: string }>()
    const initial = { label: "first" }
    const value = Signal({ value: initial })
    const tick = Signal(0)

    const Content = () => {
      useEffect(() => {
        log.push(use(Value).label)
      }, [])
      return null
    }

    const App = () => {
      use(tick)
      return (
        <Value value={use(value).value}>
          <Content />
        </Value>
      )
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["first"])

    await act(() => tick.write(1))

    expect(log).toStrictEqual(["first"])

    await act(() => value.write({ value: { label: "first" } }))

    expect(log).toStrictEqual(["first", "first"])

    await act(() => value.write({ value: { label: "second" } }))

    expect(log).toStrictEqual(["first", "first", "second"])
  })
})

describe("branch-change", () => {
  it("reveals the outer scope when a nearer provider disappears", async () => {
    const Value = createContext("fallback")
    const active = Signal(true)

    const Content = () => <p>{use(Value)}</p>

    const App = () => {
      if (use(active)) {
        return (
          <Value value="inner">
            <Content />
          </Value>
        )
      }
      return <Content />
    }

    const { act } = render(
      <Value value="outer">
        <App />
      </Value>,
    )

    expect(screen.getByText("inner")).toBeInTheDocument()

    await act(() => active.write(false))

    expect(screen.getByText("outer")).toBeInTheDocument()

    await act(() => active.write(true))

    expect(screen.getByText("inner")).toBeInTheDocument()
  })
})

describe("reorder", () => {
  it("retains consumer lifetimes under their keyed provider instances", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const order = Signal(["first", "second"])

    const Content = () => {
      const initial = useRef(() => use(Value))
      useEffect(() => {
        log.push(initial)
        return () => {
          log.push(`stop:${initial}`)
        }
      }, [])
      return (
        <p>
          {initial}:{use(Value)}
        </p>
      )
    }

    const App = () =>
      use(order).map((value) =>
        keyed(value, () => (
          <Value value={value}>
            <Content />
          </Value>
        )),
      )

    const { act } = render(<App />)

    expect(screen.getAllByRole("paragraph")).toHaveLength(2)
    expect(log).toStrictEqual(["first", "second"])
    const first = screen.getByText("first:first")
    const second = screen.getByText("second:second")

    await act(() => order.write(["second", "first"]))

    expect(screen.getAllByRole("paragraph")).toStrictEqual([second, first])
    expect(log).toStrictEqual(["first", "second"])
  })
})

describe("removal", () => {
  it("keeps departing callback ancestry available through ref detach and effect cleanup", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const active = Signal(true)

    const Content = () => {
      useEffect(
        () => () => {
          log.push(`cleanup:${use(Value)}`)
        },
        [],
      )
      return (
        <p
          ref={(element) => {
            log.push(element === null ? `detach:${use(Value)}` : `attach:${use(Value)}`)
          }}
        >
          ready
        </p>
      )
    }

    const App = () => {
      if (!use(active)) {
        return null
      }

      return (
        <Value value="inner">
          <Content />
        </Value>
      )
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["attach:inner"])

    await act(() => active.write(false))

    expect(log).toStrictEqual(["attach:inner", "detach:inner", "cleanup:inner"])

    await act(() => active.write(true))

    expect(log).toStrictEqual(["attach:inner", "detach:inner", "cleanup:inner", "attach:inner"])
  })
})

describe("tracking-owner", () => {
  it("resolves a parent's callback against the child provider environment", () => {
    const Value = createContext("fallback")

    const Content = ({ render }: { render: () => Node }) => render()

    const App = () => (
      <Value value="child">
        <Content render={() => <p>{use(Value)}</p>} />
      </Value>
    )

    render(
      <Value value="parent">
        <App />
      </Value>,
    )

    expect(screen.getByText("child")).toBeInTheDocument()
  })
})

describe("if-else", () => {
  it("does not change sibling scopes when a conditional provider becomes active", async () => {
    const Value = createContext("fallback")
    const active = Signal(false)

    const Content = ({ label }: { label: string }) => (
      <output aria-label={label}>{use(Value)}</output>
    )

    const App = () => (
      <Value value="outer">
        {use(active) && (
          <Value value="inner">
            <Content label="Inside" />
          </Value>
        )}
        <Content label="Sibling" />
      </Value>
    )

    const { act } = render(<App />)

    expect(screen.queryByLabelText("Inside")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Sibling")).toHaveTextContent("outer")

    await act(() => active.write(true))

    expect(screen.getByLabelText("Inside")).toHaveTextContent("inner")
    expect(screen.getByLabelText("Sibling")).toHaveTextContent("outer")
  })
})

describe("early-return", () => {
  it("does not retain a provider scope skipped by an early return", async () => {
    const Value = createContext("fallback")
    const active = Signal(true)

    const Content = () => <p>{use(Value)}</p>

    const App = () => {
      if (!use(active)) {
        return <Content />
      }

      return (
        <Value value="provided">
          <Content />
        </Value>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("provided")).toBeInTheDocument()

    await act(() => active.write(false))

    expect(screen.getByText("fallback")).toBeInTheDocument()
  })
})

describe("unkeyed-loop", () => {
  it("keeps repeated providers separate while their values change by position", async () => {
    const Value = createContext<string>()
    const values = Signal(["first", "second"])

    const Content = () => <p>{use(Value)}</p>

    const App = () =>
      use(values).map((value) => (
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Exercise provider identity at unkeyed positions.
        <Value value={value}>
          <Content />
        </Value>
      ))

    const { act } = render(<App />)

    expect(screen.getAllByRole("paragraph")).toHaveLength(2)
    expect(screen.getByText("first")).toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()

    await act(() => values.write(["updated", "second"]))

    expect(screen.getByText("updated")).toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()
  })
})

describe("keyed-loop", () => {
  it("recreates only a removed and reintroduced provider consumer", async () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const values = Signal(["first", "second"])

    const Content = () => {
      const initial = useRef(() => {
        const value = use(Value)
        log.push(value)
        return value
      })
      return <p>{initial}</p>
    }

    const App = () =>
      use(values).map((value) =>
        keyed(value, () => (
          <Value value={value}>
            <Content />
          </Value>
        )),
      )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["first", "second"])

    await act(() => values.write(["second"]))

    expect(log).toStrictEqual(["first", "second"])
    expect(screen.queryByText("first")).not.toBeInTheDocument()

    await act(() => values.write(["second", "first"]))

    expect(log).toStrictEqual(["first", "second", "first"])
    expect(screen.getAllByRole("paragraph")).toHaveLength(2)
  })
})
