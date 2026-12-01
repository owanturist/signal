import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

it("suspends the caller until the promise is fulfilled", async () => {
  const log: Array<string> = []

  const value = deferred<string>()
  const { promise } = value

  const Content = () => {
    const value = use(() => use(promise))
    log.push(value)

    return <p>{value}</p>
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
    await promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["ready"])
})

it("rejects promise access when the reader has no render owner", () => {
  const log: Array<string> = []

  const promise = new Promise<string>(() => undefined)
  const read = () =>
    use(() => {
      log.push("reader")
      return use(promise)
    })

  expect(read).toThrow("use can only be called while a component renders")
  expect(log).toStrictEqual(["reader"])
})
