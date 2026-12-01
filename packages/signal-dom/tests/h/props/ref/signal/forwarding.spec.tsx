import { Signal } from "@owanturist/signal"
import type { Ref } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("receives the forwarded element on attach and null on unmount", ({ monitor }) => {
  const ref = Signal<HTMLInputElement | null>(null)

  const Input = ({ ref }: { ref: Ref<HTMLInputElement> }) => <input aria-label="Name" ref={ref} />

  const { unmount } = render(<Input ref={ref} />)

  expect(ref.read(monitor)).toBe(screen.getByRole("textbox", { name: "Name" }))

  unmount()

  expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument()
  expect(ref.read(monitor)).toBeNull()
})
