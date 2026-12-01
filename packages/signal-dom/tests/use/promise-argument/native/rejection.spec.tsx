import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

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
