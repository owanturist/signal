import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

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
