import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

it("suspends and retries initialization after fulfillment", async () => {
  const log: Array<string> = []

  const value = deferred<string>()
  const tick = Signal(0)

  const Content = () => {
    const result = useRef(() => {
      log.push("init")

      return use(value.promise)
    })

    return (
      <p>
        {result}:{use(tick)}
      </p>
    )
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

  expect(screen.getByText("ready:0")).toBeInTheDocument()
  expect(screen.queryByText("loading")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["init", "init"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByText("ready:1")).toBeInTheDocument()
  expect(log).toStrictEqual(["init", "init"])
})
