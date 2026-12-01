import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("removes both native listeners with their capture flags", () => {
  const { unmount } = render(
    <button type="button" onClickCapture={() => undefined} onClick={() => undefined}>
      click
    </button>,
  )
  const element = screen.getByRole("button", { name: "click" })
  const removeListener = vi.spyOn(element, "removeEventListener")

  expect(removeListener).not.toHaveBeenCalled()

  unmount()

  expect(removeListener).toHaveBeenCalledTimes(2)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), true)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), false)
})
