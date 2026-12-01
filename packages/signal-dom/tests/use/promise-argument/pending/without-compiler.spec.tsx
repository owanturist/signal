import { SuspenseBoundary } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { readPromise } from "../../../fixtures/uncompiled"
import { deferred, render } from "../../../helpers"

it("suspends and retries using the caller owner without a transform", async () => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = () => {
    const result = readPromise(value.promise)
    log.push(result)

    return <p>{result}</p>
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["ready"])
})
