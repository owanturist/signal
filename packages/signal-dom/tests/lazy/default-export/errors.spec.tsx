import { Signal } from "@owanturist/signal"
import { type Component, ErrorBoundary, SuspenseBoundary, lazy, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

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
