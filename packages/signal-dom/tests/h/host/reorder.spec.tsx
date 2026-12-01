import { Signal } from "@owanturist/signal"
import { keyed, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

it("retains keyed elements and working listeners through insertion and reorder", async () => {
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

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("ab")
  expect(log).toStrictEqual([])

  const first = screen.getByRole("button", { name: "a" })
  const second = screen.getByRole("button", { name: "b" })

  await user.click(second)

  expect(log).toStrictEqual(["b"])

  act(() => {
    items.write(["b", "c", "a"])
  })

  expect(container.textContent).toBe("bca")
  expect(screen.getAllByRole("button")[0]).toBe(second)
  expect(screen.getAllByRole("button")[2]).toBe(first)

  await user.click(first)

  expect(log).toStrictEqual(["b", "a"])

  unmount()
})
