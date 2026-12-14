import { Signal } from "@owanturist/signal"
import {
  type Component,
  ErrorBoundary,
  type Node,
  SuspenseBoundary,
  h,
  lazy,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("shows the fallback until the imported component mounts", async () => {
    const log: Array<string> = []

    const LazyContent = lazy(() => import("../fixtures/lazy"))

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent log={log} />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      await import("../fixtures/lazy")
    })

    expect(screen.getByText("lazy content")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])
  })

  it("does not load until hidden JSX becomes active", async () => {
    const log: Array<string> = []

    const module = deferred<{ default: Component }>()
    const active = Signal(false)

    const LazyContent = lazy(() => {
      log.push("load")

      return module.promise
    })

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        {use(active) && <LazyContent />}
      </SuspenseBoundary>
    )

    const { act, container } = render(<App />)

    expect(container).toBeEmptyDOMElement()
    expect(log).toStrictEqual([])

    await act(() => {
      active.write(true)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])
  })

  it("infers props for omitted and explicit default selection", async () => {
    const Content = ({ count }: { count: number }) => <p>{count}</p>

    const load = () => Promise.resolve({ default: Content })
    const LazyDefault = lazy(load)
    const ExplicitDefault = lazy(load, "default")

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyDefault count={1} />
        <ExplicitDefault count={2} />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(screen.getByText("2")).toBeInTheDocument()

    expectTypeOf(LazyDefault).parameter(0).toExtend<{ count: number }>()
    expectTypeOf(ExplicitDefault).parameter(0).toExtend<{ count: number }>()
  })

  it("preserves empty props for loaded components without parameters", () => {
    const Content = () => <p>ready</p>

    const load = () => Promise.resolve({ default: Content })
    const LazyDefault = lazy(load)
    const ExplicitDefault = lazy(load, "default")

    expectTypeOf(LazyDefault).parameter(0).toEqualTypeOf<Record<string, never>>()
    expectTypeOf(ExplicitDefault).parameter(0).toEqualTypeOf<Record<string, never>>()
    expectTypeOf(h(LazyDefault)).toExtend<Node>()
    expectTypeOf(h(ExplicitDefault)).toExtend<Node>()

    h(LazyDefault, {
      // @ts-expect-error omitted default selection does not introduce undeclared props
      unexpected: "value",
    })
    h(ExplicitDefault, {
      // @ts-expect-error explicit default selection does not introduce undeclared props
      unexpected: "value",
    })
    const children = (
      // @ts-expect-error loaded components do not gain implicit children
      <LazyDefault>child</LazyDefault>
    )

    expectTypeOf(children).toExtend<Node>()
  })
})

describe("update", () => {
  it("forwards props and children while preserving the loaded component's hooks", async () => {
    const log: Array<string> = []

    const module = deferred<{ default: Component<{ label: string; children: Node }> }>()
    const label = Signal("first")
    const user = userEvent.setup()

    const Content = ({ label, children }: { label: string; children: Node }) => {
      const count = useRef(() => {
        log.push("init")

        return Signal(0)
      })

      useEffect(() => {
        log.push("start")
      }, [])

      return (
        <section aria-label={label}>
          <button type="button" onClick={() => count.write((value) => value + 1)}>
            {label}:{use(count)}
          </button>
          {children}
        </section>
      )
    }

    const LazyContent = lazy(() => module.promise)

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent label={use(label)}>
          <p>details</p>
        </LazyContent>
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      module.resolve({ default: Content })
      await module.promise
    })

    const button = screen.getByRole("button", { name: "first:0" })

    expect(screen.getByRole("region", { name: "first" })).toBeInTheDocument()
    expect(screen.getByText("details")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "start"])

    await user.click(button)

    expect(screen.getByRole("button", { name: "first:1" })).toBe(button)
    expect(log).toStrictEqual(["init", "start"])

    await act(() => {
      label.write("second")
    })

    expect(screen.getByRole("button", { name: "second:1" })).toBe(button)
    expect(screen.getByRole("region", { name: "second" })).toBeInTheDocument()
    expect(screen.getByText("details")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "start"])
  })
})

describe("errors", () => {
  it("retains a rejected load instead of invoking the loader again", async () => {
    const log: Array<string> = []

    const module = deferred<{ default: Component<{ version: number }> }>()
    const failure = new Error("load failed")
    const version = Signal(0)

    const LazyContent = lazy(() => {
      log.push("load")

      return module.promise
    })

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <LazyContent version={use(version)} />
        </SuspenseBoundary>
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(async () => {
      module.reject(failure)
      await module.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(() => {
      version.write(1)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["load"])
  })

  it("routes a synchronous loader error to the error boundary", () => {
    const failure = new Error("load failed")

    const LazyContent = lazy(() => {
      throw failure
    })

    render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <LazyContent />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
  })
})

describe("roots", () => {
  it("retains the load after all pending consumers unmount", async () => {
    const log: Array<string> = []

    const module = deferred<{ default: () => Node }>()

    const Content = () => {
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])
      return <p>ready</p>
    }

    const LazyContent = lazy(() => {
      log.push("load")
      return module.promise
    })

    const first = render(
      <SuspenseBoundary fallback={<p>first loading</p>}>
        <LazyContent />
      </SuspenseBoundary>,
    )
    const second = render(
      <SuspenseBoundary fallback={<p>second loading</p>}>
        <LazyContent />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("first loading")).toBeInTheDocument()
    expect(screen.getByText("second loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    first.unmount()
    second.unmount()
    module.resolve({ default: Content })
    await module.promise

    expect(screen.queryByText("ready")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    const third = render(
      <SuspenseBoundary fallback={<p>third loading</p>}>
        <LazyContent />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["load", "start"])

    third.unmount()

    expect(log).toStrictEqual(["load", "start", "stop"])
  })

  it("shares the cached load across instances, roots, and remounts", async () => {
    const log: Array<string> = []

    const module = deferred<{ default: Component<{ label: string }> }>()

    const Content = ({ label }: { label: string }) => <p>{label}</p>

    const LazyContent = lazy(() => {
      log.push("load")

      return module.promise
    })

    const first = render(
      <SuspenseBoundary fallback={<p>loading first</p>}>
        <LazyContent label="first" />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading first")).toBeInTheDocument()
    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    const second = render(
      <SuspenseBoundary fallback={<p>loading second</p>}>
        <LazyContent label="second" />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading first")).toBeInTheDocument()
    expect(screen.getByText("loading second")).toBeInTheDocument()
    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(screen.queryByText("second")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await first.act(async () => {
      module.resolve({ default: Content })
      await module.promise
    })

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    first.unmount()

    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()

    second.unmount()

    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(screen.queryByText("second")).not.toBeInTheDocument()

    render(<LazyContent label="remounted" />)

    expect(screen.getByText("remounted")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])
  })
})
