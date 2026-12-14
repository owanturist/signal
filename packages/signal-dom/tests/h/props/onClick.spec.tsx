import { Signal, untracked } from "@owanturist/signal"
import { keyed, use, useEffect } from "@owanturist/signal-dom"
import { fireEvent, screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

const INVALID_ON_CLICK_PROP_ERROR = new TypeError(
  'The "onClick" prop must be a function, null, or undefined.',
)

describe("replacement", () => {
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

    expect(container).toHaveTextContent("click")
    expect(log).toStrictEqual([])

    const element = screen.getByRole("button", { name: "click" })
    const addListener = vi.spyOn(element, "addEventListener")
    const removeListener = vi.spyOn(element, "removeEventListener")

    await user.click(element)

    expect(log).toStrictEqual(["first"])
    expect(addListener).not.toHaveBeenCalled()
    expect(removeListener).not.toHaveBeenCalled()

    await act(() => {
      label.write("second")
      tick.write(1)
    })
    await user.click(element)

    expect(log).toStrictEqual(["first", "second"])
    expect(addListener).not.toHaveBeenCalled()
    expect(removeListener).not.toHaveBeenCalled()

    await act(() => {
      tick.write(2)
    })
    await user.click(element)

    expect(log).toStrictEqual(["first", "second", "second"])
    expect(addListener).not.toHaveBeenCalled()
    expect(removeListener).not.toHaveBeenCalled()

    await act(() => {
      label.write(null)
    })
    await user.click(element)

    expect(log).toStrictEqual(["first", "second", "second"])
    expect(addListener).not.toHaveBeenCalled()
    expect(removeListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)

    await act(() => {
      label.write("third")
    })
    await user.click(element)

    expect(log).toStrictEqual(["first", "second", "second", "third"])
    expect(addListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)
    expect(removeListener).toHaveBeenCalledOnce()

    unmount()
  })
})

describe("unmount", () => {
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

    expect(container).toHaveTextContent("click")
    expect(log).toStrictEqual([])

    await act(() => {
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

    await act(() => {
      items.write(["a"])
    })

    expect(removed.parentNode).toBeNull()

    fireEvent.click(removed)

    expect(log).toStrictEqual(["b"])

    await user.click(screen.getByRole("button", { name: "a" }))

    expect(log).toStrictEqual(["b", "a"])
  })
})

describe("tracking-owner", () => {
  it("keeps handler reads untracked and restores the dispatching effect's tracking", async () => {
    const log: Array<number | string> = []

    const user = userEvent.setup()
    const source = Signal(0)
    const tick = Signal(0)
    const ref = Signal<HTMLButtonElement | null>(null)

    const App = () => {
      useEffect(() => {
        untracked(ref)!.click()
        log.push(`effect:${use(tick)}`)
      }, [])

      return (
        <button
          type="button"
          ref={ref}
          onClick={() => {
            log.push(use(source))
          }}
        >
          click
        </button>
      )
    }

    const { act, container, unmount } = render(<App />)

    expect(container).toHaveTextContent("click")
    expect(log).toStrictEqual([0, "effect:0"])

    await act(() => {
      source.write(1)
    })

    expect(log).toStrictEqual([0, "effect:0"])

    await act(() => {
      tick.write(1)
    })

    expect(log).toStrictEqual([0, "effect:0", 1, "effect:1"])

    await user.click(screen.getByRole("button", { name: "click" }))

    expect(log).toStrictEqual([0, "effect:0", 1, "effect:1", 1])

    unmount()
  })
})

describe("errors", () => {
  it("rejects a signal-valued handler instead of treating it as a binding", () => {
    const handler = Signal(() => () => undefined)

    expect(() =>
      render(
        <button
          type="button"
          // @ts-expect-error Signal-valued listeners are intentionally rejected at runtime.
          onClick={handler}
        >
          action
        </button>,
      ),
    ).toThrow(INVALID_ON_CLICK_PROP_ERROR)
  })
})
