import { SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("cleans fallback effects before starting revealed content effects", async () => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = () => {
    const result = use(value.promise)

    useEffect(() => {
      log.push("start:content")
    }, [])

    return <p>{result}</p>
  }

  const Fallback = () => {
    useEffect(() => {
      log.push("start:fallback")

      return () => {
        log.push("stop:fallback")
      }
    }, [])

    return <p>loading</p>
  }

  const { act } = render(
    <SuspenseBoundary fallback={<Fallback />}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["start:fallback"])

  await act(async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["start:fallback", "stop:fallback", "start:content"])
})
