import { Signal } from "@owanturist/signal"
import { keyed, use } from "@owanturist/signal-dom"
import { fireEvent, screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("disconnects the native listener so detached clicks do nothing", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const active = Signal(false)

  const App = () => (
    <button type="button" onClick={use(active) ? () => log.push("click") : undefined}>
      click
    </button>
  )

  const { act, container, unmount } = render(<App />)
  const element = screen.getByRole("button", { name: "click" })
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([])

  act(() => {
    active.write(true)
  })

  expect(addListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)

  await user.click(element)

  expect(log).toStrictEqual(["click"])

  unmount()
  fireEvent.click(element)

  expect(container.childNodes).toHaveLength(0)
  expect(element.parentNode).toBeNull()
  expect(removeListener).toHaveBeenCalledExactlyOnceWith(
    "click",
    addListener.mock.calls[0]?.[1],
    false,
  )
  expect(log).toStrictEqual(["click"])
})

it("disconnects a removed keyed item's listener while the root remains active", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const items = Signal(["a", "b"])

  const App = () => (
    <div>
      {use(items).map((item) =>
        keyed(item, () => (
          <button type="button" onClick={() => log.push(item)}>
            {item}
          </button>
        )),
      )}
    </div>
  )

  const { act } = render(<App />)
  const removed = screen.getByRole("button", { name: "b" })

  expect(log).toStrictEqual([])

  await user.click(removed)

  expect(log).toStrictEqual(["b"])

  act(() => {
    items.write(["a"])
  })

  expect(removed.parentNode).toBeNull()

  fireEvent.click(removed)

  expect(log).toStrictEqual(["b"])

  await user.click(screen.getByRole("button", { name: "a" }))

  expect(log).toStrictEqual(["b", "a"])
})
