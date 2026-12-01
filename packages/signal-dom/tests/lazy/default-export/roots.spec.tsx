import { Signal } from "@owanturist/signal"
import { type Component, SuspenseBoundary, lazy, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("defers loading and shares the promise across instances, roots, and remounts", async () => {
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
      {use(active) && <LazyContent label="first" />}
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
