import { Signal } from "@owanturist/signal"
import { fireEvent, screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("disconnects the native listener and clears the ref", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const ref = Signal<HTMLButtonElement | null>(null)

  const { container, unmount } = render(
    <button type="button" ref={ref} onClick={() => log.push("click")}>
      click
    </button>,
  )
  const element = ref.read(monitor)

  expect(container.textContent).toBe("click")
  expect(element).toBe(screen.getByRole("button", { name: "click" }))
  expect(log).toStrictEqual([])

  await user.click(element!)

  expect(log).toStrictEqual(["click"])

  unmount()
  fireEvent.click(element!)

  expect(container.childNodes).toHaveLength(0)
  expect(ref.read(monitor)).toBeNull()
  expect(element?.parentNode).toBeNull()
  expect(log).toStrictEqual(["click"])
})
