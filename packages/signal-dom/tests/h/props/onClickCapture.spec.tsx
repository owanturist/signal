import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

describe("event-handler", () => {
  it("passes native targets through capture, target, and bubble phases in order", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

    render(
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents: verifies native event propagation through a parent element.
      <fieldset
        aria-label="Event boundary"
        onClickCapture={function (this: HTMLFieldSetElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
          expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
          log.push("capture")
        }}
        onClick={function (this: HTMLFieldSetElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
          expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
          log.push("bubble")
        }}
      >
        <button type="button" onClick={() => log.push("target")}>
          click
        </button>
      </fieldset>,
    )

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "click" }))

    expect(log).toStrictEqual(["capture", "target", "bubble"])
  })
})

describe("replacement", () => {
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
})

describe("unmount", () => {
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
})
