import { Signal } from "@owanturist/signal"
import { type Component, SuspenseBoundary, lazy, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("shows the fallback until the imported component mounts", async () => {
  const log: Array<string> = []

  const LazyContent = lazy(() => import("../../fixtures/lazy"))

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyContent log={log} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    await import("../../fixtures/lazy")
  })

  expect(screen.getByText("lazy content")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])
})

it("does not load until hidden JSX becomes active", () => {
  const log: Array<string> = []

  const module = deferred<{ default: Component }>()
  const active = Signal(false)

  const LazyContent = lazy(() => {
    log.push("load")

    return module.promise
  })

  const App = () => (
    <SuspenseBoundary fallback={<p>loading</p>}>{use(active) && <LazyContent />}</SuspenseBoundary>
  )

  const { act, container } = render(<App />)

  expect(container).toBeEmptyDOMElement()
  expect(log).toStrictEqual([])

  act(() => {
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
