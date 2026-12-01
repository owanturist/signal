import { useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("calls the ref with the connected element before effects", () => {
  const log: Array<unknown> = []

  const App = () => {
    useEffect(() => {
      log.push("effect")
    }, [])

    return (
      <button
        type="button"
        ref={(element) => {
          log.push(element, element?.isConnected ?? false)
        }}
      >
        ready
      </button>
    )
  }

  render(<App />)

  const element = screen.getByRole("button", { name: "ready" })

  expect(log).toStrictEqual([element, true, "effect"])
})
