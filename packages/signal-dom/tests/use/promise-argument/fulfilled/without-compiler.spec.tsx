import { screen } from "@testing-library/dom"

import { readPromise } from "../../../fixtures/uncompiled"
import { render } from "../../../helpers"

it("reads an available value using the caller owner without a transform", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), { status: "fulfilled", value: "ready" })

  const Content = () => {
    const result = readPromise(promise)
    log.push(result)

    return <p>{result}</p>
  }

  render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["ready"])
})
