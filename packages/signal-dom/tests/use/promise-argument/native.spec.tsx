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
