import { Signal } from "@owanturist/signal"
import { ErrorBoundary, type Ref, SuspenseBoundary, lazy, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("roots", () => {
  it("forwards a ref prop to the loaded component's native element", async () => {
    const log: Array<HTMLInputElement | null> = []

    const Content = ({ ref }: { ref: Ref<HTMLInputElement> }) => (
      <input aria-label="Name" ref={ref} />
    )

    const LazyContent = lazy(() => Promise.resolve({ default: Content }))

    const { act, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent
          ref={(element) => {
            log.push(element)
          }}
        />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      await Promise.resolve()
    })

    expect(log).toStrictEqual([screen.getByRole("textbox", { name: "Name" })])

    unmount()

    expect(log).toStrictEqual([expect.any(HTMLInputElement), null])
  })

  it.each([
    {
      export: "default",
      create: () => lazy(() => import("../fixtures/lazy")),
      settle: () => import("../fixtures/lazy"),
    },
    {
      export: "named",
      create: () => lazy(() => import("../fixtures/lazy-named"), "NamedContent"),
      settle: () => import("../fixtures/lazy-named"),
    },
  ])("cleans the loaded $export component's effects on unmount", async ({ create, settle }) => {
    const log: Array<string> = []

    const LazyContent = create()

    const { act, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent log={log} />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      await settle()
    })

    expect(screen.getByText("lazy content")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])

    unmount()

    expect(log).toStrictEqual(["start", "stop"])
  })
})

describe("update", () => {
  it("suspends the loaded component while keeping the loader cached", async () => {
    const log: Array<string> = []

    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const pending = deferred<string>()
    const promise = Signal(ready)

    const Content = ({ promise }: { promise: Promise<string> }) => <p>{use(promise)}</p>

    const LazyContent = lazy(() => {
      log.push("load")
      return Promise.resolve({ default: Content })
    })

    const App = () => (
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent promise={use(promise)} />
      </SuspenseBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("ready")).toBeInTheDocument()

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(async () => {
      pending.resolve("updated")
      await pending.promise
    })

    expect(screen.getByText("updated")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])
  })
})

describe("errors", () => {
  it("routes a loaded component failure to its error boundary without reloading", async () => {
    const log: Array<string> = []

    const broken = Signal(false)

    const Content = ({ broken }: { broken: boolean }) => {
      if (broken) {
        throw new Error("content failed")
      }
      return <p>ready</p>
    }

    const LazyContent = lazy(() => {
      log.push("load")
      return Promise.resolve({ default: Content })
    })

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <LazyContent broken={use(broken)} />
        </SuspenseBoundary>
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("ready")).toBeInTheDocument()

    await act(() => broken.write(true))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])
  })
})
