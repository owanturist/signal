import { SuspenseBoundary, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

it("discards uncommitted hook values and never starts speculative effects", async () => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = () => {
    useRef(() => {
      log.push("init")

      return {}
    })
    useEffect(() => {
      log.push("start")
    }, [])

    return <p>{use(value.promise)}</p>
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["init"])

  await act(async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["init", "init", "start"])
})
