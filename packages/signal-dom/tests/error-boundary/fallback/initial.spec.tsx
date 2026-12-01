import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("suspends in the enclosing suspense boundary", async () => {
  const value = deferred<string>()

  const Broken = () => {
    throw new Error("failed")
  }

  const Fallback = () => <p>{use(value.promise)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading fallback</p>}>
      <ErrorBoundary fallback={<Fallback />}>
        <Broken />
      </ErrorBoundary>
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading fallback")).toBeInTheDocument()

  await act(async () => {
    value.resolve("error message")
    await value.promise
  })

  expect(screen.getByText("error message")).toBeInTheDocument()
})
