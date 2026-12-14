import { Signal } from "@owanturist/signal"
import { type Component, ErrorBoundary, SuspenseBoundary, lazy, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

const INVALID_LAZY_DEFAULT_EXPORT_ERROR = new TypeError(
  'The "lazy" export "default" must be a component function or JSX element.',
)
const INVALID_LAZY_NAMED_EXPORT_ERROR = new TypeError(
  'The "lazy" export "content" must be a component function or JSX element.',
)
const INVALID_LAZY_LOADER_RESULT_ERROR = new TypeError('The "lazy" loader must return a promise.')

describe("initial", () => {
  it("retries a synchronous loader throw after its consumer receives new props", async () => {
    const log: Array<string> = []

    const tick = Signal(0)
    const failure = new Error("loader failed")
    const load = vi
      .fn()
      .mockImplementationOnce(() => {
        log.push("throw")
        throw failure
      })
      .mockImplementation(() => {
        log.push("load")
        return Promise.resolve({ default: () => <p>ready</p> })
      })
    const Content = lazy<{ tick: number }>(load)

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content tick={use(tick)} />
        </SuspenseBoundary>
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["throw"])

    await act(async () => {
      tick.write(1)
      await Promise.resolve()
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["throw", "load"])
  })

  it("retains a rejected returned promise across retries", async () => {
    const log: Array<string> = []

    const tick = Signal(0)
    const pending = deferred<{ default: (props: { tick: number }) => null }>()
    const Content = lazy(() => {
      log.push("load")
      return pending.promise
    })

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content tick={use(tick)} />
        </SuspenseBoundary>
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(async () => {
      pending.reject(new Error("load failed"))
      await pending.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])

    await act(() => tick.write(1))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["load"])
  })

  it("keeps separately defined wrappers' loader caches independent", async () => {
    const log: Array<string> = []

    const Loaded = () => <p>ready</p>
    const load = () => {
      log.push("load")
      return Promise.resolve({ default: Loaded })
    }
    const First = lazy(load)
    const Second = lazy(load)

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <First />
        <Second />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["load", "load"])

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(screen.getAllByText("ready")).toHaveLength(2)
    expect(log).toStrictEqual(["load", "load"])
  })
})

describe("errors", () => {
  it.each([
    null,
    undefined,
    42,
    {},
    { default: "div" },
    { default: { kind: "native", tag: "div", props: {} } },
    { default: { kind: "component", type: () => null, props: {} } },
  ])("rejects a module without a component or JSX default export: %s", (module) => {
    const promise = Promise.resolve(module)
    Object.assign(promise, { status: "fulfilled", value: module })
    const Content = lazy<Component>(
      // @ts-expect-error Pass an invalid default export to exercise runtime validation.
      () => promise,
    )

    expect(() => render(<Content />)).toThrow(INVALID_LAZY_DEFAULT_EXPORT_ERROR)
  })

  it("rejects a named export that is neither a component nor JSX", () => {
    const module = { content: "div" }
    const promise = Promise.resolve(module)
    Object.assign(promise, { status: "fulfilled", value: module })
    const Content = lazy<{ content: Component }, "content">(
      // @ts-expect-error Pass an invalid named export to exercise runtime validation.
      () => promise,
      "content",
    )

    expect(() => render(<Content />)).toThrow(INVALID_LAZY_NAMED_EXPORT_ERROR)
  })

  it("rejects a synchronous module result instead of a promise", () => {
    const Content = lazy(
      // @ts-expect-error Loaders must return a promise.
      () => ({ default: () => <p>ready</p> }),
    )

    expect(() => render(<Content />)).toThrow(INVALID_LAZY_LOADER_RESULT_ERROR)
  })
})
