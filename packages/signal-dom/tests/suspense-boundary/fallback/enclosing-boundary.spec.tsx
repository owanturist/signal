import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("delegates suspension to the enclosing boundary", async () => {
  const content = deferred<string>()
  const fallback = deferred<string>()

  const Content = ({ promise }: { promise: Promise<string> }) => <p>{use(promise)}</p>

  const { act } = render(
    <SuspenseBoundary fallback={<p>outer loading</p>}>
      <SuspenseBoundary fallback={<Content promise={fallback.promise} />}>
        <Content promise={content.promise} />
      </SuspenseBoundary>
    </SuspenseBoundary>,
  )

  expect(screen.getByText("outer loading")).toBeInTheDocument()

  await act(async () => {
    fallback.resolve("inner loading")
    await fallback.promise
  })

  expect(screen.getByText("inner loading")).toBeInTheDocument()

  await act(async () => {
    content.resolve("ready")
    await content.promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
})
