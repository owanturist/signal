import { type Monitor, type ReadableSignal, Signal, untracked } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { USE_IN_DOM_BINDING_ERROR } from "../../fixtures/errors"
import { render } from "../../helpers"

describe("update", () => {
  it("coalesces binding reads into the root microtask", async () => {
    const log: Array<string> = []

    const source = Signal("first")
    const title: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")

        return source.read(monitor)
      },
    }

    const { unmount } = render(<section aria-label="Preview" title={title} />)

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
    expect(log).toStrictEqual(["read"])

    source.write("second")
    source.write("third")
    source.write("fourth")

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
    expect(log).toStrictEqual(["read"])

    await Promise.resolve()

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("fourth")
    expect(log).toStrictEqual(["read", "read"])

    unmount()
  })
})

describe("replacement", () => {
  it("switches dependencies inside the same readable and disconnects the previous source", async () => {
    const log: Array<string> = []

    const selected = Signal(false)
    const first = Signal("first")
    const second = Signal("second")
    const title: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")
        return (selected.read(monitor) ? second : first).read(monitor)
      },
    }

    const { act } = render(
      <button type="button" title={title}>
        action
      </button>,
    )

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "first")
    expect(log).toStrictEqual(["read"])

    await act(() => selected.write(true))

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "second")
    expect(log).toStrictEqual(["read", "read"])

    await act(() => first.write("ignored"))

    expect(log).toStrictEqual(["read", "read"])

    await act(() => second.write("updated"))

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "updated")
    expect(log).toStrictEqual(["read", "read", "read"])
  })
})

describe("commit-order-and-roots", () => {
  it("keeps the remaining consumer subscribed after one binding is removed", async () => {
    const log: Array<string> = []

    const visible = Signal(true)
    const value = Signal("first")
    const source: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")
        return value.read(monitor)
      },
    }

    const App = () => (
      <button type="button" title={use(visible) ? source : undefined} className={source}>
        action
      </button>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "first")
    expect(screen.getByRole("button", { name: "action" })).toHaveClass("first")
    expect(log).toStrictEqual(["read", "read"])

    await act(() => visible.write(false))

    expect(screen.getByRole("button", { name: "action" })).not.toHaveAttribute("title")
    expect(log).toStrictEqual(["read", "read", "read"])

    await act(() => value.write("second"))

    expect(screen.getByRole("button", { name: "action" })).toHaveClass("second")
    expect(log).toStrictEqual(["read", "read", "read", "read"])
  })
})

describe("errors-and-owner", () => {
  it("rejects ambient reads during native value coercion", async () => {
    const log: Array<string> = []

    const tracked = Signal(0)
    const unrelated = Signal("first")
    const title = {
      read(monitor: Monitor) {
        tracked.read(monitor)
        log.push("read")
        return {
          toString() {
            log.push("coerce")
            expect(() => use(unrelated)).toThrow(USE_IN_DOM_BINDING_ERROR)
            return untracked(unrelated)
          },
        }
      },
    }

    const { act } = render(
      <button
        type="button"
        // @ts-expect-error The object value probes native coercion separately from the binding read.
        title={title}
      >
        preview
      </button>,
    )

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "first")
    expect(log).toStrictEqual(["read", "coerce"])

    await act(() => unrelated.write("second"))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "first")
    expect(log).toStrictEqual(["read", "coerce"])

    await act(() => tracked.write(1))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "second")
    expect(log).toStrictEqual(["read", "coerce", "read", "coerce"])
  })

  it.each([
    { name: "signal", value: Signal("inner"), expected: "inner" },
    { name: "promise", value: Promise.resolve("inner"), expected: "[object Promise]" },
  ])(
    "does not recursively unwrap a $name returned by a property binding",
    ({ value, expected }) => {
      const source = { read: () => value }

      render(
        <button
          type="button"
          // @ts-expect-error Returning a signal or promise probes native coercion without recursive unwrapping.
          title={source}
        >
          preview
        </button>,
      )

      expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", expected)
      expect(value).not.toHaveProperty("status")
    },
  )
})
