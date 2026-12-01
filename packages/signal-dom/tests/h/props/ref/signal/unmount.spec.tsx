import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("clears the signal when the element unmounts", ({ monitor }) => {
  const ref = Signal<HTMLDivElement | null>(null)

  const { unmount } = render(<div ref={ref}>ready</div>)

  expect(ref.read(monitor)).toBe(screen.getByText("ready"))

  unmount()

  expect(ref.read(monitor)).toBeNull()
})
