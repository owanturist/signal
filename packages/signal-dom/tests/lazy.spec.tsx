// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import {
  type Child,
  type Component,
  ErrorBoundary,
  SuspenseBoundary,
  lazy,
  read,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { deferred, render } from "./helpers"

it("loads on first render and shares its promise across instances, roots, and remounts", async () => {
  const log: Array<string> = []

  const module = deferred<{ default: Component<{ label: string }> }>()
  const active = Signal(false)

  const Content = ({ label }: { label: string }) => <p>{label}</p>

  const LazyContent = lazy(() => {
    log.push("load")

    return module.promise
  })

  const App = () => (
    <SuspenseBoundary fallback={<p>loading first</p>}>
      {read(active) && <LazyContent label="first" />}
    </SuspenseBoundary>
  )

  const first = render(<App />)

  expect(screen.queryByText("loading first")).not.toBeInTheDocument()
  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(log).toStrictEqual([])

  first.act(() => {
    active.write(true)
  })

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
  expect(screen.getByText("first")).toBeInTheDocument()
  expect(screen.getByText("second")).toBeInTheDocument()
  expect(log).toStrictEqual(["load"])

  first.unmount()

  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(screen.getByText("second")).toBeInTheDocument()

  second.unmount()

  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(screen.queryByText("second")).not.toBeInTheDocument()

  render(<LazyContent label="remounted" />)

  expect(screen.getByText("remounted")).toBeInTheDocument()
  expect(log).toStrictEqual(["load"])
})

it("forwards props and children while preserving the loaded component's hooks", async () => {
  const log: Array<string> = []

  const module = deferred<{ default: Component<{ label: string; children: Child }> }>()
  const label = Signal("first")
  const user = userEvent.setup()

  const Content = ({ label, children }: { label: string; children: Child }) => {
    const count = useRef(() => {
      log.push("init")

      return Signal(0)
    })

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return (
      <section aria-label={label}>
        <button type="button" onClick={() => count.write((value) => value + 1)}>
          {label}:{read(count)}
        </button>
        {children}
      </section>
    )
  }

  const LazyContent = lazy(() => module.promise)

  const App = () => (
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyContent label={read(label)}>
        <p>details</p>
      </LazyContent>
    </SuspenseBoundary>
  )

  const { act, unmount } = render(<App />)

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

  act(() => {
    label.write("second")
  })

  expect(screen.getByRole("button", { name: "second:1" })).toBe(button)
  expect(screen.getByRole("region", { name: "second" })).toBeInTheDocument()
  expect(screen.getByText("details")).toBeInTheDocument()
  expect(log).toStrictEqual(["init", "start"])

  unmount()

  expect(log).toStrictEqual(["init", "start", "stop"])
})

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
        <LazyContent version={read(version)} />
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

  act(() => {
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

it("loads an actual dynamic import", async () => {
  const log: Array<string> = []

  const LazyContent = lazy(() => import("./fixtures/lazy"))

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyContent log={log} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    await import("./fixtures/lazy")
  })

  expect(screen.getByText("lazy content")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  unmount()

  expect(log).toStrictEqual(["start", "stop"])
})

it("loads a named component from a module without a default export", async () => {
  const log: Array<string> = []

  const LazyContent = lazy(() => import("./fixtures/lazy-named"), "NamedContent")

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyContent log={log} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    await import("./fixtures/lazy-named")
  })

  expect(screen.getByText("lazy content")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  unmount()

  expect(log).toStrictEqual(["start", "stop"])
})

it("checks export names and infers props from the selected component", async () => {
  const Default = ({ count }: { count: number }) => <p>{count}</p>

  const Named = ({ label }: { label: string }) => <p>{label}</p>

  const load = () => Promise.resolve({ default: Default, named: Named, version: 1 })
  const LazyDefault = lazy(load)
  const LazyNamed = lazy(load, "named")
  const ExplicitDefault = lazy(load, "default")

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyDefault count={1} />
      <LazyNamed label="named" />
      <ExplicitDefault count={2} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()

  await act(async () => {
    await Promise.resolve()
  })

  expect(screen.getByText("1")).toBeInTheDocument()
  expect(screen.getByText("named")).toBeInTheDocument()
  expect(screen.getByText("2")).toBeInTheDocument()

  expectTypeOf(LazyDefault).parameter(0).toExtend<{ count: number }>()
  expectTypeOf(LazyNamed).parameter(0).toExtend<{ label: string }>()
  expectTypeOf(ExplicitDefault).parameter(0).toExtend<{ count: number }>()

  // @ts-expect-error the module does not export this name
  lazy(load, "Missing")
  // @ts-expect-error the selected export must be a component
  lazy(load, "version")
  // @ts-expect-error a module without a default export requires an export name
  lazy(() => import("./fixtures/lazy-named"))

  // @ts-expect-error selected component props retain their types
  const wrong = <LazyNamed label={1} />
  // @ts-expect-error selected component props remain required
  const missing = <LazyNamed />
  // @ts-expect-error default export props cannot be used for the named component
  const other = <LazyNamed count={1} />

  expect(wrong.kind).toBe("component")
  expect(missing.kind).toBe("component")
  expect(other.kind).toBe("component")
})
