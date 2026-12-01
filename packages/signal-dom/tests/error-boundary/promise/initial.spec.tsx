import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("renders a caller-provided recovery value without showing the fallback", async () => {
  const value = deferred<string>()
  const recovered = value.promise.catch(() => "recovered")

  const Content = () => <p>{use(recovered)}</p>

  const { act } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>
    </ErrorBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()

  await act(async () => {
    value.reject(new Error("request failed"))
    await recovered
  })

  expect(screen.getByText("recovered")).toBeInTheDocument()
  expect(screen.queryByText("failed")).not.toBeInTheDocument()
})
