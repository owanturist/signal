import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

it("suspends the caller until the promise is fulfilled", async () => {
  const log: Array<string> = []

  const value = deferred<string>()
  const { promise } = value

  const Content = ({ read }: { read: () => string }) => {
    const value = read()
    log.push(value)

    return <p>{value}</p>
  }

  const Parent = () => {
    const read = () => use(promise)

    return <Content read={read} />
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Parent />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    value.resolve("ready")
    await promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["ready"])
})
