import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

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
