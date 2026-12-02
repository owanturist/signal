import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

describe("fulfillment", () => {
  it.each([
    {
      kind: "object",
      create: (promise: Promise<string>) => ({
        // biome-ignore lint/suspicious/noThenProperty: intentionally exercises the PromiseLike API
        then: promise.then.bind(promise),
      }),
    },
    {
      kind: "callable",
      create: (promise: Promise<string>) =>
        Object.assign(() => "called as a reader", {
          // biome-ignore lint/suspicious/noThenProperty: a callable thenable must be read as a promise
          then: promise.then.bind(promise),
        }),
    },
  ])("suspends and publishes fulfillment fields for a $kind thenable", async ({ create }) => {
    const value = deferred<string>()
    const thenable = create(value.promise)

    const Content = () => <p>{use(thenable)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(thenable).toHaveProperty("status", "pending")
    expect(thenable).not.toHaveProperty("value")
    expect(thenable).not.toHaveProperty("reason")

    await act(async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(thenable).toHaveProperty("status", "fulfilled")
    expect(thenable).toHaveProperty("value", "ready")
    expect(thenable).not.toHaveProperty("reason")
  })
})

describe("rejection", () => {
  it.each([
    {
      kind: "object",
      create: (promise: Promise<string>) => ({
        // biome-ignore lint/suspicious/noThenProperty: intentionally exercises the PromiseLike API
        then: promise.then.bind(promise),
      }),
    },
    {
      kind: "callable",
      create: (promise: Promise<string>) =>
        Object.assign(() => "called as a reader", {
          // biome-ignore lint/suspicious/noThenProperty: a callable thenable must be read as a promise
          then: promise.then.bind(promise),
        }),
    },
  ])("publishes rejection fields for a $kind thenable", async ({ create }) => {
    const value = deferred<string>()
    const thenable = create(value.promise)
    const failure = new Error("failed")

    const Content = () => <p>{use(thenable)}</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(thenable).toHaveProperty("status", "pending")

    await act(async () => {
      value.reject(failure)
      await value.promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(thenable).toHaveProperty("status", "rejected")
    expect(thenable).toHaveProperty("reason", failure)
    expect(thenable).not.toHaveProperty("value")
  })
})

describe("external-status", () => {
  it("honors the first settlement when a malformed thenable settles twice and throws", async () => {
    const thenable = {
      // biome-ignore lint/suspicious/noThenProperty: intentionally malformed thenable input
      then(resolve: (value: string) => void, reject: (error: unknown) => void) {
        resolve("ready")
        reject(new Error("late rejection"))
        throw new Error("late throw")
      },
    } as PromiseLike<string>

    const Content = () => <p>{use(thenable)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      await Promise.resolve(thenable)
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(thenable).toHaveProperty("status", "fulfilled")
    expect(thenable).toHaveProperty("value", "ready")
    expect(thenable).not.toHaveProperty("reason")
  })

  it("assimilates even synchronously fulfilling thenables through a microtask", async () => {
    const thenable = {
      // biome-ignore lint/suspicious/noThenProperty: tests synchronous thenable assimilation
      then(resolve: (value: string) => void) {
        resolve("ready")
      },
    } as PromiseLike<string>

    const Content = () => <p>{use(thenable)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      await Promise.resolve(thenable)
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it("reads externally supplied settled accessor metadata synchronously", () => {
    const thenable = {
      get status() {
        return "fulfilled"
      },
      get value() {
        return "ready"
      },
      // biome-ignore lint/suspicious/noThenProperty: settled metadata bypasses thenable subscription
      then: () => {
        throw new Error("must not subscribe")
      },
    }

    const Content = () => <p>{use(thenable)}</p>

    render(<Content />)

    expect(screen.getByText("ready")).toBeInTheDocument()
  })
})
