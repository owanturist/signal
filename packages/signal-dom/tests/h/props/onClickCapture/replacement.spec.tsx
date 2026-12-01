import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("updates capture and bubbling callbacks while preserving native event order and targets", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const label = Signal("first")

  const App = () => {
    const current = use(label)

    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents: verifies native event propagation through a parent element.
      <fieldset
        aria-label="Event boundary"
        onClickCapture={function (this: HTMLFieldSetElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
          expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
          log.push(`capture:${current}`)
        }}
        onClick={function (this: HTMLFieldSetElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
          expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
          log.push(`bubble:${current}`)
        }}
      >
        <button
          type="button"
          onClick={() => log.push("target")}
          onDoubleClick={() => log.push("double")}
        >
          click
        </button>
      </fieldset>
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([])

  const element = screen.getByRole("group", { name: "Event boundary" })
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  await user.click(screen.getByRole("button", { name: "click" }))

  expect(log).toStrictEqual(["capture:first", "target", "bubble:first"])

  await user.dblClick(screen.getByRole("button", { name: "click" }))

  expect(log).toStrictEqual([
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "double",
  ])

  act(() => {
    label.write("second")
  })
  await user.click(screen.getByRole("button", { name: "click" }))

  expect(log).toStrictEqual([
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "double",
    "capture:second",
    "target",
    "bubble:second",
  ])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  unmount()

  expect(removeListener).toHaveBeenCalledTimes(2)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), true)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), false)
})
