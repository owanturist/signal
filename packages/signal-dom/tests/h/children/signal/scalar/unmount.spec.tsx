import { type ReadableSignal, Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("discards queued and future reads after unmount", () => {
  const log: Array<string> = []

  const value = Signal("first")
  const source: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return value.read(monitor)
    },
  }

  const { act, unmount } = render(<output aria-label="Value">{source}</output>)

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
  expect(log).toStrictEqual(["read"])

  act(() => {
    value.write("pending")
    unmount()
  })

  expect(screen.queryByRole("status", { name: "Value" })).not.toBeInTheDocument()
  expect(log).toStrictEqual(["read"])

  act(() => {
    value.write("after unmount")
  })

  expect(log).toStrictEqual(["read"])
})
