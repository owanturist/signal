import { Signal } from "@owanturist/signal"
import {
  type Component,
  ErrorBoundary,
  type Node,
  SuspenseBoundary,
  createContext,
  memo,
  use,
  useMemo,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "./helpers"

describe("construction", () => {
  it("defers component execution until mounting and comparison until an update", () => {
    const log: Array<string> = []

    const Content = memo(
      () => {
        log.push("render")
        return null
      },
      () => {
        log.push("compare")
        return true
      },
    )
    const child = <Content />

    expect(log).toStrictEqual([])

    render(child)

    expect(log).toStrictEqual(["render"])
  })

  it("keeps a wrapped context usable as a provider", () => {
    const Value = createContext<string>()
    const Provider = memo(Value)

    const Content = () => <p>{use(Value)}</p>

    render(
      <Provider value="provided">
        <Content />
      </Provider>,
    )

    expect(screen.getByRole("paragraph")).toHaveTextContent("provided")
  })

  it("retains the component's context association through memo wrappers", () => {
    const Value = createContext<string>()

    const Panel = ({ label, children }: { label: string; children?: Node }) => (
      <Value value={label}>{children}</Value>
    )
    Panel.Provider = Value

    const Wrapped = memo(memo(Panel))
    const Content = () => <p>{use(Wrapped)}</p>

    expect(Wrapped.Provider).toBe(Value)

    render(
      <Wrapped label="provided">
        <Content />
      </Wrapped>,
    )

    expect(screen.getByRole("paragraph")).toHaveTextContent("provided")
  })

  it("keeps a wrapped Suspense boundary able to catch suspension", () => {
    const { promise } = deferred<string>()
    const Boundary = memo(SuspenseBoundary)

    const Content = () => <p>{use(promise)}</p>

    render(
      <Boundary fallback={<p>loading</p>}>
        <Content />
      </Boundary>,
    )

    expect(screen.getByRole("paragraph")).toHaveTextContent("loading")
  })

  it("keeps a wrapped error boundary able to catch render errors", () => {
    const Boundary = memo(ErrorBoundary)

    const Content = () => {
      throw new Error("render failed")
    }

    render(
      <Boundary fallback={<p>failed</p>}>
        <Content />
      </Boundary>,
    )

    expect(screen.getByRole("paragraph")).toHaveTextContent("failed")
  })

  it("uses an explicit display name and allows an independent override", () => {
    const Status = () => null
    Status.displayName = "Connection status"

    const Wrapped = memo(Status)

    expect(Wrapped.displayName).toBe("memo(Connection status)")

    Wrapped.displayName = "Custom status"

    expect(Wrapped.displayName).toBe("Custom status")
    expect(Status.displayName).toBe("Connection status")
  })

  it("falls back to the function name when displayName is undefined", () => {
    const Status: Component = () => null
    Status.displayName = undefined

    expect(memo(Status)).toHaveProperty("displayName", "memo(Status)")
  })

  it("allows overriding the generic display name of an anonymous component", () => {
    const Content = memo(
      () => null,
      () => true,
    )

    expect(Content.displayName).toBe("Memo")

    Content.displayName = "Content"

    expect(Content.displayName).toBe("Content")
  })
})

describe("public-types", () => {
  it("preserves the associated provider type when a component has other static fields", () => {
    const Value = createContext<number>()

    const Panel = () => null
    Panel.Provider = Value
    Panel.version = 1

    const Wrapped = memo(Panel)

    expectTypeOf(Wrapped.Provider).toEqualTypeOf<typeof Value>()
    expectTypeOf(Wrapped).not.toHaveProperty("version")
  })

  it("preserves the relationship between generic JSX props", () => {
    const Content = memo(<T,>({ value, format }: { value: T; format: (value: T) => string }) => (
      <p>{format(value)}</p>
    ))

    render(<Content value={42} format={(value) => value.toFixed(1)} />)

    expect(screen.getByRole("paragraph")).toHaveTextContent("42.0")
  })

  it("preserves declared props and supplies readonly comparator inputs", () => {
    const Content = memo(
      ({ label }: { label: string }) => <p>{label}</p>,
      (previous, next) => {
        expectTypeOf(previous).toEqualTypeOf<{ readonly label: string }>()
        expectTypeOf(next).toEqualTypeOf<typeof previous>()
        return previous.label === next.label
      },
    )

    expectTypeOf(Content).parameter(0).toEqualTypeOf<{ label: string }>()
    expect(<Content label="ready" />).toBeDefined()
  })

  it("requires the comparator to return a boolean synchronously", () => {
    type Comparator = NonNullable<Parameters<typeof memo>[1]>

    expectTypeOf<() => Promise<boolean>>().not.toExtend<Comparator>()
  })
})

describe("identity", () => {
  it("treats separate wrappers around the same component as distinct types", () => {
    const active = Signal(false)

    const Content = () => <p>ready</p>
    const First = memo(Content)
    const Second = memo(Content)

    const App = () => (use(active) ? <Second /> : <First />)

    const { act } = render(<App />)
    const first = screen.getByRole("paragraph")

    expect(first).toHaveTextContent("ready")

    act(() => active.write(true))

    expect(screen.getByRole("paragraph")).not.toBe(first)
  })
})

describe("props-change", () => {
  it("compares prop values with Object.is", () => {
    const log: Array<number> = []

    const value = Signal(Number.NaN)
    const tick = Signal(0)

    const Content = memo(({ count }: { count: number }) => {
      log.push(count)
      return null
    })

    const App = () => {
      use(tick)
      return <Content count={use(value)} />
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual([Number.NaN])

    act(() => tick.write(1))
    expect(log).toStrictEqual([Number.NaN])

    act(() => value.write(0))
    expect(log).toStrictEqual([Number.NaN, 0])

    act(() => value.write(-0))
    expect(log).toStrictEqual([Number.NaN, 0, -0])
  })

  it("skips rendering when useMemo recomputes and returns the same prop reference", () => {
    const log: Array<string> = []

    const first = { label: "first" }
    const input = Signal({ value: first })

    const Content = memo(({ value }: { value: { label: string } }) => {
      log.push(`render:${value.label}`)
      return <p>{value.label}</p>
    })

    const App = () => {
      const current = use(input)
      const value = useMemo(() => {
        log.push("compute")
        return current.value
      }, [current])

      return <Content value={value} />
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["compute", "render:first"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first")

    act(() => input.write({ value: first }))

    expect(log).toStrictEqual(["compute", "render:first", "compute"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first")

    act(() => input.write({ value: { label: "second" } }))

    expect(log).toStrictEqual(["compute", "render:first", "compute", "compute", "render:second"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("second")
  })

  it("compares children by reference and notices their removal", () => {
    const log: Array<string> = []

    const child = <span>same text</span>
    const children = Signal<typeof child | undefined>(child)
    const tick = Signal(0)

    const Content = memo(({ children }: { children?: typeof child }) => {
      log.push("render")
      return <p>{children ?? "empty"}</p>
    })

    const App = () => {
      use(tick)
      return <Content>{use(children)}</Content>
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["render"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("same text")

    act(() => tick.write(1))
    expect(log).toStrictEqual(["render"])

    act(() => children.write(<span>same text</span>))
    expect(log).toStrictEqual(["render", "render"])

    act(() => children.write(undefined))
    expect(log).toStrictEqual(["render", "render", "render"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("empty")
  })

  it("compares incoming props against the last rendered props", () => {
    const log: Array<string> = []

    const Content = memo(
      ({ label }: { label: string }) => <p>{label}</p>,
      (previous, next) => {
        log.push(`${previous.label}:${next.label}`)
        return next.label === "skip"
      },
    )

    const { rerender } = render(<Content label="first" />)

    expect(log).toStrictEqual([])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first")

    rerender(<Content label="skip" />)
    expect(log).toStrictEqual(["first:skip"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first")

    rerender(<Content label="next" />)
    expect(log).toStrictEqual(["first:skip", "first:next"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("next")

    rerender(<Content label="last" />)
    expect(log).toStrictEqual(["first:skip", "first:next", "next:last"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("last")
  })

  it("renders after a custom comparator returns false for empty props", () => {
    const log: Array<string> = []

    const tick = Signal(0)

    const Content = memo(
      () => {
        log.push("render")
        return null
      },
      () => false,
    )

    const App = () => {
      use(tick)
      return <Content />
    }

    const { act } = render(<App />)

    expect(log).toStrictEqual(["render"])

    act(() => tick.write(1))
    expect(log).toStrictEqual(["render", "render"])
  })

  it("routes a comparator error to the enclosing error boundary", () => {
    const label = Signal("ready")

    const Content = memo(
      ({ label }: { label: string }) => <p>{label}</p>,
      () => {
        throw new Error("comparison failed")
      },
    )

    const App = () => (
      <ErrorBoundary fallback={({ error }) => <p>{String(error)}</p>}>
        <Content label={use(label)} />
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("paragraph")).toHaveTextContent("ready")

    act(() => label.write("updated"))
    expect(screen.getByRole("paragraph")).toHaveTextContent("Error: comparison failed")
  })
})

describe("tracking-owner", () => {
  it("renders independently for prop, signal, context, and promise updates", async () => {
    const log: Array<string> = []

    const label = Signal("a")
    const source = Signal("first")
    const provided = Signal("before")
    const tick = Signal(0)
    const Value = createContext<string>()
    const { promise, resolve } = deferred<string>()

    const Content = memo(({ prefix }: { prefix: string }) => {
      const value = use(source)
      const context = use(Value)
      log.push(`${prefix}:${value}:${context}`)

      return (
        <p>
          {prefix}:{value}:{context}:{use(promise)}
        </p>
      )
    })

    const App = () => (
      <Value value={use(provided)}>
        <output aria-label="Parent tick">{use(tick)}</output>
        <SuspenseBoundary fallback="loading">
          <Content prefix={use(label)} />
        </SuspenseBoundary>
      </Value>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["a:first:before"])
    expect(screen.queryByRole("paragraph")).not.toBeInTheDocument()
    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.getByRole("status", { name: "Parent tick" })).toHaveTextContent("0")

    await act(async () => {
      resolve("ready")
      await promise
    })
    expect(log).toStrictEqual(["a:first:before", "a:first:before"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("a:first:before:ready")

    act(() => tick.write(1))
    expect(log).toStrictEqual(["a:first:before", "a:first:before"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("a:first:before:ready")
    expect(screen.getByRole("status", { name: "Parent tick" })).toHaveTextContent("1")

    act(() => label.write("b"))
    expect(log).toStrictEqual(["a:first:before", "a:first:before", "b:first:before"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("b:first:before:ready")

    act(() => source.write("second"))
    expect(log).toStrictEqual([
      "a:first:before",
      "a:first:before",
      "b:first:before",
      "b:second:before",
    ])
    expect(screen.getByRole("paragraph")).toHaveTextContent("b:second:before:ready")

    act(() => provided.write("after"))
    expect(log).toStrictEqual([
      "a:first:before",
      "a:first:before",
      "b:first:before",
      "b:second:before",
      "b:second:after",
    ])
    expect(screen.getByRole("paragraph")).toHaveTextContent("b:second:after:ready")
  })

  it("renders for its own queued signal update even when the parent also renders", () => {
    const log: Array<string> = []

    const parentCount = Signal(0)
    const childCount = Signal(0)

    const Content = memo(
      ({ label }: { label: string }) => {
        const count = use(childCount)
        log.push(`render:${count}`)
        return (
          <span>
            {label}:{count}
          </span>
        )
      },
      () => {
        log.push("compare")
        return true
      },
    )

    const App = () => (
      <div role="status">
        {use(parentCount)}:<Content label="child" />
      </div>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["render:0"])
    expect(screen.getByRole("status")).toHaveTextContent("0:child:0")

    act(() => parentCount.write(1))
    expect(log).toStrictEqual(["render:0", "compare"])
    expect(screen.getByRole("status")).toHaveTextContent("1:child:0")

    act(() => {
      parentCount.write(2)
      childCount.write(3)
    })
    expect(log).toStrictEqual(["render:0", "compare", "render:3"])
    expect(screen.getByRole("status")).toHaveTextContent("2:child:3")
  })

  it("renders when its context changes even when its props remain equal", () => {
    const log: Array<string> = []

    const Value = createContext<string>()
    const value = Signal("first")

    const Content = memo(
      () => {
        const current = use(Value)
        log.push(current)
        return <p>{current}</p>
      },
      () => {
        log.push("compare")
        return true
      },
    )

    const App = () => (
      <Value value={use(value)}>
        <Content />
      </Value>
    )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["first"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first")

    act(() => value.write("second"))
    expect(log).toStrictEqual(["first", "second"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("second")
  })

  it("keeps skipped props when a descendant schedules work through a boundary", () => {
    const log: Array<string> = []

    const label = Signal("first")
    const count = Signal(0)

    const Child = () => <span>{use(count)}</span>

    const Content = memo(
      ({ label }: { label: string }) => {
        log.push(label)
        return (
          <p>
            {label}:<Child />
          </p>
        )
      },
      () => true,
    )

    const App = () => <Content label={use(label)} />

    const { act } = render(
      <SuspenseBoundary fallback="loading">
        <App />
      </SuspenseBoundary>,
    )

    expect(log).toStrictEqual(["first"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first:0")

    act(() => label.write("skipped"))
    expect(log).toStrictEqual(["first"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first:0")

    act(() => count.write(1))
    expect(log).toStrictEqual(["first"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first:1")
  })

  it("keeps skipped props when its own update is routed through a boundary", () => {
    const label = Signal("first")
    const count = Signal(0)

    const Content = memo(
      ({ label }: { label: string }) => (
        <p>
          {label}:{use(count)}
        </p>
      ),
      () => true,
    )

    const App = () => <Content label={use(label)} />

    const { act } = render(
      <ErrorBoundary fallback="failed">
        <App />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("paragraph")).toHaveTextContent("first:0")

    act(() => label.write("skipped"))
    expect(screen.getByRole("paragraph")).toHaveTextContent("first:0")

    act(() => count.write(1))
    expect(screen.getByRole("paragraph")).toHaveTextContent("first:1")
  })

  it("preserves queued boundary work when a parent above it also renders", () => {
    const parent = Signal(0)
    const child = Signal(0)

    const Content = memo(
      () => <p>{use(child)}</p>,
      () => true,
    )

    const App = () => (
      <>
        <output aria-label="Parent">{use(parent)}</output>
        <SuspenseBoundary fallback="loading">
          <Content />
        </SuspenseBoundary>
      </>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("status", { name: "Parent" })).toHaveTextContent("0")
    expect(screen.getByRole("paragraph")).toHaveTextContent("0")

    act(() => {
      parent.write(1)
      child.write(2)
    })
    expect(screen.getByRole("status", { name: "Parent" })).toHaveTextContent("1")
    expect(screen.getByRole("paragraph")).toHaveTextContent("2")
  })

  it("retries retained content when its promise settles", async () => {
    const log: Array<string> = []

    const ready = Promise.resolve("first")
    Object.assign(ready, { status: "fulfilled", value: "first" })
    const pending = deferred<string>()
    const value = Signal(ready)

    const Content = memo(
      () => {
        const current = use(use(value))
        log.push(current)
        return <p>{current}</p>
      },
      () => {
        log.push("compare")
        return true
      },
    )

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(log).toStrictEqual(["first"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("first")

    act(() => value.write(pending.promise))
    expect(log).toStrictEqual(["first"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("loading")

    await act(async () => {
      pending.resolve("second")
      await pending.promise
    })
    expect(log).toStrictEqual(["first", "second"])
    expect(screen.getByRole("paragraph")).toHaveTextContent("second")
  })
})
