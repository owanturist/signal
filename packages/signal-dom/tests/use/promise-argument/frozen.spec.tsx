import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

describe("fulfillment", () => {
  it("suspends and resolves without adding status fields", async () => {
    const value = deferred<string>()
    const promise = Object.freeze(value.promise)

    const Content = () => <p>{use(promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(promise).not.toHaveProperty("status")

    await act(async () => {
      value.resolve("ready")
      await promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(promise).not.toHaveProperty("status")
  })
})

describe("rejection", () => {
  it("shows the error fallback without mutating the frozen promise", async () => {
    const value = deferred<string>()
    const promise = Object.freeze(value.promise)

    const Content = () => <p>{use(promise)}</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(promise).not.toHaveProperty("status")

    await act(async () => {
      value.reject(new Error("failed"))
      await promise.catch(() => undefined)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(promise).not.toHaveProperty("status")
    expect(promise).not.toHaveProperty("value")
    expect(promise).not.toHaveProperty("reason")
  })
})
