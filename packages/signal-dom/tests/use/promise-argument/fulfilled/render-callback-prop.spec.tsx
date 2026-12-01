import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("returns the available value", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), { status: "fulfilled", value: "ready" })

  const Content = ({ read }: { read: () => string }) => {
    const value = read()
    log.push(value)

    return <p>{value}</p>
  }

  const Parent = () => {
    const read = () => use(promise)

    return <Content read={read} />
  }

  render(<Parent />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["ready"])
})
