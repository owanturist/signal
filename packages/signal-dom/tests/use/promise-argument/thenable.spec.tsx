import { SuspenseBoundary, use } from "@owanturist/signal-dom"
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
