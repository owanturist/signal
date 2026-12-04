import {
  type Element,
  ErrorBoundary,
  SuspenseBoundary,
  lazy,
  useEffect,
} from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("reveals default and named JSX exports from a dynamic import", async () => {
    const LazyDefault = lazy(() => import("../fixtures/lazy-static"))
    const LazyNamed = lazy(() => import("../fixtures/lazy-static"), "NamedContent")

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyDefault />
        <LazyNamed />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      await import("../fixtures/lazy-static")
    })

    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(screen.getByText("Default content")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Named heading" })).toBeInTheDocument()
    expect(screen.getByText("Named content")).toBeInTheDocument()
  })

  it("rejects props and children on static exports", () => {
    const load = () => Promise.resolve({ default: <p>default</p>, named: <p>named</p> })
    const LazyDefault = lazy(load)
    const selectNamed = lazy<Awaited<ReturnType<typeof load>>, "named">
    const LazyNamed = selectNamed(load, "named")
    const withProp = (
      <LazyDefault
        // @ts-expect-error A static export has no props.
        label="extra"
      />
    )
    const withChildren = (
      // @ts-expect-error A static export has no children prop.
      <LazyNamed>extra</LazyNamed>
    )

    expectTypeOf([withProp, withChildren]).toExtend<Array<Element>>()
  })

  it("preserves component props when the export name can select JSX or a component", () => {
    const Component = ({ label }: { label: string }) => <p>{label}</p>

    const load = () => Promise.resolve({ component: Component, static: <p>static</p> })
    const select = lazy<Awaited<ReturnType<typeof load>>, "component" | "static">

    expectTypeOf(select).returns.parameter(0).toEqualTypeOf<{ label: string }>()
  })
})

describe("errors", () => {
  it("routes a static subtree's render failure to its enclosing error boundary", async () => {
    const Content = () => {
      throw new Error("render failed")
    }

    const LazyContent = lazy(() => Promise.resolve({ default: <Content /> }))

    const { act } = render(
      <ErrorBoundary fallback={({ error }) => <p>{String(error)}</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <LazyContent />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("Error: render failed")).toBeInTheDocument()
  })
})

describe("roots", () => {
  it("shares the load while giving each mount its own DOM and effect lifecycle", async () => {
    const log: Array<string> = []

    const module = deferred<{ default: Element }>()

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

    await first.act(async () => {
      module.resolve({ default: <Content /> })
      await module.promise
    })

    const firstNodes = within(first.container).getAllByText("ready")
    const secondNode = within(second.container).getByText("ready")

    expect(firstNodes).toHaveLength(2)
    expect(new Set([...firstNodes, secondNode]).size).toBe(3)
    expect(log).toStrictEqual(["load", "start", "start", "start"])

    first.unmount()

    expect(within(first.container).queryByText("ready")).not.toBeInTheDocument()
    expect(secondNode).toBeInTheDocument()
    expect(log).toStrictEqual(["load", "start", "start", "start", "stop", "stop"])

    const remount = render(<LazyContent />)

    expect(firstNodes).not.toContain(within(remount.container).getByText("ready"))
    expect(log).toStrictEqual(["load", "start", "start", "start", "stop", "stop", "start"])
  })
})
