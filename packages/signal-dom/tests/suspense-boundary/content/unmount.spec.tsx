import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { type Deferred, deferred, render } from "../../helpers"

it.each([
  {
    outcome: "resolves",
    settle: (value: Deferred<string>) => value.resolve("late"),
  },
  {
    outcome: "rejects",
    settle: (value: Deferred<string>) => value.reject(new Error("late")),
  },
])("ignores a promise that $outcome after disposal", async ({ settle }) => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = () => {
    log.push("render")

    return <p>{use(value.promise)}</p>
  }

  const { act, container, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["render"])

  unmount()

  expect(container).toBeEmptyDOMElement()

  await act(async () => {
    settle(value)
    await value.promise.catch(() => undefined)
  })

  expect(container).toBeEmptyDOMElement()
  expect(log).toStrictEqual(["render"])
})
