import type { Ref } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("receives the forwarded element on attach and null on unmount", () => {
  const log: Array<HTMLInputElement | null> = []

  const ref = (element: HTMLInputElement | null) => {
    log.push(element)
  }

  const Input = ({ ref }: { ref: Ref<HTMLInputElement> }) => <input aria-label="Name" ref={ref} />

  const { unmount } = render(<Input ref={ref} />)

  const element = screen.getByRole("textbox", { name: "Name" })

  expect(log).toStrictEqual([element])

  unmount()

  expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument()
  expect(log).toStrictEqual([element, null])
})
