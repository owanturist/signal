import { Signal } from "@owanturist/signal"
import { use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("returns the available value once and retains it", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), {
    status: "fulfilled",
    value: "ready",
  })
  const tick = Signal(0)

  const Content = () => {
    const value = useRef(() => {
      log.push("init")

      return use(promise)
    })

    return (
      <p>
        {value}:{use(tick)}
      </p>
    )
  }

  const { act } = render(<Content />)

  expect(screen.getByText("ready:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["init"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByText("ready:1")).toBeInTheDocument()
  expect(log).toStrictEqual(["init"])
})
