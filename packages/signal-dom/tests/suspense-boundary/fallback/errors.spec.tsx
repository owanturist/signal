import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("delegates errors to the enclosing error boundary", () => {
  const value = deferred<string>()

  const Content = () => <p>{use(value.promise)}</p>

  const BrokenFallback = () => {
    throw new Error("fallback failed")
  }

  render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <SuspenseBoundary fallback={<BrokenFallback />}>
        <Content />
      </SuspenseBoundary>
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
})
