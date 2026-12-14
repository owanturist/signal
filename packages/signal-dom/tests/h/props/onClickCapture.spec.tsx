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

    await act(() => {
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

describe("errors", () => {
  it("passes the native event through preventDefault and stopPropagation", () => {
    const log: Array<Event> = []

    render(
      <fieldset
        aria-label="Outer"
        onClickCapture={(event: Event) => {
          log.push(event)
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        <button
          type="button"
          onClick={(event: Event) => {
            log.push(event)
          }}
        >
          action
        </button>
      </fieldset>,
    )

    expect(log).toStrictEqual([])

    const event = new MouseEvent("click", { bubbles: true, cancelable: true })
    const dispatched = screen.getByRole("button", { name: "action" }).dispatchEvent(event)

    expect(dispatched).toBe(false)
    expect(event.defaultPrevented).toBe(true)
    expect(log).toStrictEqual([event])
  })

  it("receives a non-bubbling event during capture without bubbling it to parents", () => {
    const log: Array<string> = []

    render(
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents: tests native event propagation
      <fieldset
        aria-label="Outer"
        onClickCapture={() => {
          log.push("capture")
        }}
        onClick={() => {
          log.push("bubble")
        }}
      >
        <button
          type="button"
          onClick={() => {
            log.push("target")
          }}
        >
          action
        </button>
      </fieldset>,
    )

    expect(log).toStrictEqual([])

    screen
      .getByRole("button", { name: "action" })
      .dispatchEvent(new MouseEvent("click", { bubbles: false }))

    expect(log).toStrictEqual(["capture", "target"])
  })
})
