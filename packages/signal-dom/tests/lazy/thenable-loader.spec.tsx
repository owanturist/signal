import { Signal } from "@owanturist/signal"
import { ErrorBoundary, type Node, SuspenseBoundary, lazy, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("update", () => {
  it("reuses the same thenable across retries and later props", async () => {
    const log: Array<string> = []

    const module = deferred<{ default: ({ label }: { label: string }) => Node }>()
    const label = Signal("first")

    const Content = ({ label }: { label: string }) => <p>{label}</p>

    const LazyContent = lazy(() => {
      log.push("load")
      // biome-ignore lint/suspicious/noThenProperty: deliberately tests PromiseLike assimilation
      return { then: module.promise.then.bind(module.promise) }
    })

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent label={use(label)} />
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(() => label.write("second"))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(async () => {
      module.resolve({ default: Content })
      await module.promise
    })

    expect(screen.getByText("second")).toBeInTheDocument()

    await act(() => label.write("third"))

    expect(screen.getByText("third")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])
  })
})

describe("errors", () => {
  it("routes a rejected thenable load to the error boundary", async () => {
    const module = deferred<{ default: () => Node }>()

    // biome-ignore lint/suspicious/noThenProperty: deliberately tests PromiseLike assimilation
    const LazyContent = lazy(() => ({ then: module.promise.then.bind(module.promise) }))

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <LazyContent />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      module.reject(new Error("failed"))
      await module.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
  })
})
