import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

describe("fulfillment", () => {
  it.each(["ready", undefined])(
    "publishes pending then fulfilled status with value %s and no rejection reason",
    async (result) => {
      const value = deferred<typeof result>()

      const Content = () => <p>{String(use(value.promise))}</p>

      const { act } = render(
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>,
      )

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(value.promise).toHaveProperty("status", "pending")
      expect(value.promise).not.toHaveProperty("value")
      expect(value.promise).not.toHaveProperty("reason")

      await act(async () => {
        value.resolve(result)
        await value.promise
      })

      expect(screen.getByText(String(result))).toBeInTheDocument()
      expect(value.promise).toHaveProperty("status", "fulfilled")
      expect(value.promise).toHaveProperty("value", result)
      expect(value.promise).not.toHaveProperty("reason")
    },
  )
})

describe("rejection", () => {
  it.each([new Error("request failed"), null, undefined])(
    "publishes rejected status and exact reason %s",
    async (reason) => {
      const log: Array<string> = []

      const value = deferred<string>()

      const Content = () => <p>{use(value.promise)}</p>

      const Fallback = () => {
        log.push("fallback")

        return <p>failed</p>
      }

      const { act } = render(
        <ErrorBoundary fallback={<Fallback />}>
          <SuspenseBoundary fallback={<p>loading</p>}>
            <Content />
          </SuspenseBoundary>
        </ErrorBoundary>,
      )

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual([])
      expect(value.promise).toHaveProperty("status", "pending")
      expect(value.promise).not.toHaveProperty("value")
      expect(value.promise).not.toHaveProperty("reason")

      await act(async () => {
        value.reject(reason)
        await value.promise.catch(() => undefined)
      })

      expect(screen.getByText("failed")).toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["fallback"])
      expect(value.promise).toHaveProperty("status", "rejected")
      expect(value.promise).toHaveProperty("reason", reason)
      expect(value.promise).not.toHaveProperty("value")
    },
  )
})

describe("external-status", () => {
  it("routes a status getter that starts throwing at settlement to the boundary", async () => {
    const pending = deferred<string>()
    const failure = new Error("status failed")
    let broken = false
    let status: unknown
    const promise = Object.defineProperty(pending.promise, "status", {
      get() {
        if (broken) {
          throw failure
        }
        return status
      },
      set(value: unknown) {
        status = value
      },
    })

    const Content = () => <p>{use(promise)}</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      broken = true
      pending.resolve("ready")
      await promise
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
  })

  it.each([
    {
      name: "read-only status",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "status", { value: undefined }),
    },
    {
      name: "read-only value",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "value", { value: "reserved" }),
    },
    {
      name: "throwing status setter",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "status", {
          get: () => undefined,
          set: () => {
            throw new Error("setter")
          },
        }),
    },
    {
      name: "throwing value setter",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "value", {
          set: () => {
            throw new Error("setter")
          },
        }),
    },
    {
      name: "ignored value assignment",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "value", {
          get: () => "reserved",
          set: () => undefined,
        }),
    },
  ])("resolves using the internal record despite $name", async ({ decorate }) => {
    const pending = deferred<string>()
    const promise = decorate(pending.promise)

    const Content = () => <p>{use(promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      pending.resolve("ready")
      await promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it.each([
    {
      name: "read-only reason",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "reason", { value: "reserved" }),
    },
    {
      name: "throwing reason setter",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "reason", {
          set: () => {
            throw new Error("setter")
          },
        }),
    },
    {
      name: "ignored reason assignment",
      decorate: (promise: Promise<string>) =>
        Object.defineProperty(promise, "reason", {
          get: () => "reserved",
          set: () => undefined,
        }),
    },
  ])("rejects with the actual reason despite $name", async ({ decorate }) => {
    const log: Array<Error> = []

    const pending = deferred<string>()
    const failure = new Error("actual failure")
    const promise = decorate(pending.promise)

    const Content = () => {
      try {
        return <p>{use(promise)}</p>
      } catch (error) {
        if (error instanceof Error) {
          // Filter out suspension signals so the log contains only errors.
          log.push(error)
        }

        throw error
      }
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      pending.reject(failure)
      await promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([failure])
  })

  it.each([
    {
      name: "then",
      define: (promise: Promise<string>, error: Error) =>
        // biome-ignore lint/suspicious/noThenProperty: tests an exceptional promise getter
        Object.defineProperty(promise, "then", {
          get: () => {
            throw error
          },
        }),
    },
    {
      name: "status",
      define: (promise: Promise<string>, error: Error) =>
        Object.defineProperty(promise, "status", {
          get: () => {
            throw error
          },
        }),
    },
    {
      name: "value",
      define: (promise: Promise<string>, error: Error) =>
        Object.defineProperties(promise, {
          status: { value: "fulfilled" },
          value: {
            get: () => {
              throw error
            },
          },
        }),
    },
    {
      name: "reason",
      define: (promise: Promise<string>, error: Error) =>
        Object.defineProperties(promise, {
          status: { value: "rejected" },
          reason: {
            get: () => {
              throw error
            },
          },
        }),
    },
  ])("propagates an exception from the $name getter", ({ define }) => {
    const failure = new Error("getter failed")
    const promise = define(Promise.resolve("unused"), failure)

    const Content = () => <p>{use(promise)}</p>

    expect(() => render(<Content />)).toThrow(failure)
  })

  it("overwrites conflicting fields only when publishing the corresponding settlement", async () => {
    const pending = deferred<string>()
    const promise = Object.assign(pending.promise, { value: "stale", reason: "reserved" })

    const Content = () => <p>{use(promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(promise).toHaveProperty("value", "stale")
    expect(promise).toHaveProperty("reason", "reserved")

    await act(async () => {
      pending.resolve("ready")
      await promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(promise).toHaveProperty("status", "fulfilled")
    expect(promise).toHaveProperty("value", "ready")
    expect(promise).toHaveProperty("reason", "reserved")
  })
})
