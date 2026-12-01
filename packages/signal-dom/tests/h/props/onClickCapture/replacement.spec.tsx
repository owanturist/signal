import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("updates both callbacks while retaining their native listeners", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const label = Signal("first")

  const App = () => {
    const current = use(label)

    return (
      <button
        type="button"
        onClickCapture={() => log.push(`capture:${current}`)}
        onClick={() => log.push(`bubble:${current}`)}
      >
        click
      </button>
    )
  }

  const { act } = render(<App />)
  const element = screen.getByRole("button", { name: "click" })
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  expect(log).toStrictEqual([])

  await user.click(element)

  expect(log).toStrictEqual(["capture:first", "bubble:first"])

  act(() => {
    label.write("second")
  })
  await user.click(element)

  expect(log).toStrictEqual(["capture:first", "bubble:first", "capture:second", "bubble:second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()
})
