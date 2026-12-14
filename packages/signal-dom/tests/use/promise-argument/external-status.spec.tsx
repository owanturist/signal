import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { type Deferred, deferred, render } from "../../helpers"

describe("fulfillment", () => {
  it.each(["pending", "loading"])(
    "preserves provider-owned %s status and reads the result without publishing value or reason",
    async (status) => {
      const value = deferred<string>()
      const promise = Object.assign(value.promise, { status })

      const Content = () => <p>{use(promise)}</p>

      const { act } = render(
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>,
      )

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(promise.status).toBe(status)

      await act(async () => {
        value.resolve("ready")
        await promise
      })

      expect(screen.getByText("ready")).toBeInTheDocument()
      expect(promise.status).toBe(status)
      expect(promise).not.toHaveProperty("value")
      expect(promise).not.toHaveProperty("reason")
    },
  )
})

describe("external-status", () => {
  it.each([
    { status: "pending" },
    { status: "fulfilled", value: "changed" },
    { status: "rejected", reason: new Error("changed") },
  ])("retains the first terminal result when metadata changes to $status", async (fields) => {
    const promise = Promise.resolve("ready")
    Object.assign(promise, { status: "fulfilled", value: "ready" })
    const tick = Signal(0)

    const Content = () => {
      use(tick)
      return <p>{use(promise)}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()

    await act(() => {
      Object.assign(promise, fields)
      tick.write(1)
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
  })

  it.each([
    {
      status: "fulfilled",
      fields: { value: "ready" },
      settle: (def: Deferred<string>) => def.resolve("ready"),
      expected: "ready",
    },
    {
      status: "rejected",
      fields: { reason: "request failed" },
      settle: (def: Deferred<string>) => def.reject("request failed"),
      expected: "failed",
    },
  ])(
    "honors $status fields before settlement callbacks run",
    async ({ status, fields, settle, expected }) => {
      const log: Array<string> = []

      const value = deferred<string>()
      const tick = Signal(0)
      const promise = Object.assign(value.promise, { status: "pending" })

      const Content = () => {
        use(tick)
        log.push(promise.status)

        return <p>{use(promise)}</p>
      }

      const { act } = render(
        <ErrorBoundary fallback={<p>failed</p>}>
          <SuspenseBoundary fallback={<p>loading</p>}>
            <Content />
          </SuspenseBoundary>
        </ErrorBoundary>,
      )

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(log).toStrictEqual(["pending"])

      await act(() => {
        Object.assign(promise, { status, ...fields })
        settle(value)
        tick.write(1) // Force a retry before promise settlement callbacks run, using the assigned fields.
      })

      expect(screen.getByText(expected)).toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["pending", status])

      await act(async () => {
        await promise.catch(() => undefined)
      })

      expect(log).toStrictEqual(["pending", status])
    },
  )
})

describe("rejection", () => {
  it.each(["pending", "loading"])(
    "preserves provider-owned %s fields after rejection",
    async (status) => {
      const value = deferred<string>()
      const promise = Object.assign(value.promise, { status })
      const failure = new Error("failed")

      const Content = () => <p>{use(promise)}</p>

      const { act } = render(
        <ErrorBoundary fallback={<p>failed</p>}>
          <SuspenseBoundary fallback={<p>loading</p>}>
            <Content />
          </SuspenseBoundary>
        </ErrorBoundary>,
      )

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(promise.status).toBe(status)

      await act(async () => {
        value.reject(failure)
        await promise.catch(() => undefined)
      })

      expect(screen.getByText("failed")).toBeInTheDocument()
      expect(promise.status).toBe(status)
      expect(promise).not.toHaveProperty("value")
      expect(promise).not.toHaveProperty("reason")
    },
  )
})
