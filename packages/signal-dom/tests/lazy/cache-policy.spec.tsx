import { Signal } from "@owanturist/signal"
import { type Component, ErrorBoundary, SuspenseBoundary, lazy, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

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

    act(() => tick.write(1))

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
  it.each([null, undefined, 42, {}, { default: "div" }])(
    "rejects a module without a callable default export: %s",
    (module) => {
      const promise = Promise.resolve(module)
      Object.assign(promise, { status: "fulfilled", value: module })
      const Content = lazy<Component>(
        // @ts-expect-error A noncallable default export must reach the runtime export guard.
        () => promise,
      )

      expect(() => render(<Content />)).toThrow(
        new TypeError('The "lazy" export "default" must be a component function.'),
      )
    },
  )

  it("rejects a noncallable selected named export", () => {
    const module = { Named: "div" }
    const promise = Promise.resolve(module)
    Object.assign(promise, { status: "fulfilled", value: module })
    const Content = lazy<{ Named: Component }, "Named">(
      // @ts-expect-error A noncallable named export must reach the runtime export guard.
      () => promise,
      "Named",
    )

    expect(() => render(<Content />)).toThrow(
      new TypeError('The "lazy" export "Named" must be a component function.'),
    )
  })

  it("rejects a synchronous module result instead of a promise", () => {
    const Content = lazy(
      // @ts-expect-error Loaders must return a promise.
      () => ({ default: () => <p>ready</p> }),
    )

    expect(() => render(<Content />)).toThrow(
      new TypeError('The "lazy" loader must return a promise.'),
    )
  })
})
