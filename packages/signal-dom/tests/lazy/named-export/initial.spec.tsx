import { SuspenseBoundary, lazy } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("renders the selected export without requiring a default", async () => {
  const log: Array<string> = []

  const LazyContent = lazy(() => import("../../fixtures/lazy-named"), "NamedContent")

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyContent log={log} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    await import("../../fixtures/lazy-named")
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
  lazy(() => import("../../fixtures/lazy-named"))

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
