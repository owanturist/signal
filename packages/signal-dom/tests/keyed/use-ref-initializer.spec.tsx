import { Signal } from "@owanturist/signal"
import { keyed, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

it("preserves the identity of a following hook after callbacks return or throw", () => {
  const log: Array<unknown> = []

  const tick = Signal(0)
  const failure = new Error("scope failed")

  const Content = () => {
    const value = use(tick)
    useRef(() => {
      expect(() =>
        keyed("failed", () => {
          throw failure
        }),
      ).toThrow(failure)
      keyed("successful", () => undefined)
    })
    const saved = useRef(() => {
      log.push("initialize")
      return value
    })
    log.push(saved)

    return (
      <p>
        {saved}:{value}
      </p>
    )
  }

  const { act } = render(<Content />)

  expect(screen.getByText("0:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["initialize", 0])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByText("0:1")).toBeInTheDocument()
  expect(log).toStrictEqual(["initialize", 0, 0])
})
