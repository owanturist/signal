import { useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("calls the ref with null before cleaning up effects", () => {
  const log: Array<unknown> = []

  const App = () => {
    useEffect(
      () => () => {
        log.push("cleanup")
      },
      [],
    )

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

  const { unmount } = render(<App />)
  const element = screen.getByRole("button", { name: "ready" })

  expect(log).toStrictEqual([element, true])

  unmount()

  expect(log).toStrictEqual([element, true, null, false, "cleanup"])
})
