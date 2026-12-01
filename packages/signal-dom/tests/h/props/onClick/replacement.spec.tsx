import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { fireEvent, screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("invokes the latest callback while retaining the native listener", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const label = Signal<string | null>("first")
  const tick = Signal(0)

  const App = () => {
    use(tick)

    const current = use(label)

    return (
      <button type="button" onClick={current === null ? undefined : () => log.push(current)}>
        click
      </button>
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([])

  const element = screen.getByRole("button", { name: "click" })
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  await user.click(element)

  expect(log).toStrictEqual(["first"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  act(() => {
    label.write("second")
    tick.write(1)
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  act(() => {
    tick.write(2)
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  act(() => {
    label.write(null)
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)

  act(() => {
    label.write("third")
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second", "second", "third"])
  expect(addListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)
  expect(removeListener).toHaveBeenCalledOnce()

  unmount()
  fireEvent.click(element)

  expect(log).toStrictEqual(["first", "second", "second", "third"])
  expect(addListener).toHaveBeenCalledOnce()
  expect(removeListener).toHaveBeenCalledTimes(2)
  expect(removeListener).toHaveBeenLastCalledWith("click", addListener.mock.calls[0]?.[1], false)
})
