import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

it("returns the current value without subscribing the component", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const source = Signal(1)

  const App = () => {
    log.push("render")

    return (
      <button
        type="button"
        onClick={() => {
          expect(use((current) => current)).toBe(monitor)
          log.push(`click:${use(source)}`)
        }}
      >
        read
      </button>
    )
  }

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("read")
  expect(log).toStrictEqual(["render"])

  await user.click(screen.getByRole("button", { name: "read" }))

  expect(log).toStrictEqual(["render", "click:1"])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", "click:1"])

  await user.click(screen.getByRole("button", { name: "read" }))

  expect(log).toStrictEqual(["render", "click:1", "click:2"])

  unmount()
})
