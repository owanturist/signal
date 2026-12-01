import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("returns the available value", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), { status: "fulfilled", value: "ready" })

  const Content = () => {
    const value = use(() => use(promise))
    log.push(value)

    return <p>{value}</p>
  }

  render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["ready"])
})

it("rejects promise access when the reader has no render owner", () => {
  const log: Array<string> = []

  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "fulfilled",
    value: "ready",
  })
  const read = () =>
    use(() => {
      log.push("reader")
      return use(promise)
    })

  expect(read).toThrow("use can only be called while a component renders")
  expect(log).toStrictEqual(["reader"])
})
