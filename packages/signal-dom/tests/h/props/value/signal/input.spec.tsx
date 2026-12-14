import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../../helpers"

describe("component-render", () => {
  it("restores native edits without writing back to the signal", async ({ monitor }) => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const value = Signal("hello")
    const tick = Signal(0)

    const App = () => {
      use(tick)
      log.push("render")

      return (
        <section aria-label="Preview">
          <input aria-label="Message" value={value} />
        </section>
      )
    }

    const { act, unmount } = render(<App />)
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

    expect(input.value).toBe("hello")
    expect(value.read(monitor)).toBe("hello")
    expect(log).toStrictEqual(["render"])

    await user.clear(input)
    await user.type(input, "edited")

    expect(input).toHaveValue("edited")

    expect(value.read(monitor)).toBe("hello")

    await act(() => {
      tick.write(1)
    })

    expect(input.value).toBe("hello")
    expect(log).toStrictEqual(["render", "render"])

    unmount()
  })
})

describe("signal-write", () => {
  it("patches the bound value without rendering the component", async () => {
    const log: Array<string> = []

    const value = Signal("first")

    const App = () => {
      log.push("render")

      return <input aria-label="Message" value={value} />
    }

    const { act } = render(<App />)

    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("first")
    expect(log).toStrictEqual(["render"])

    await act(() => {
      value.write("second")
    })

    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("second")
    expect(log).toStrictEqual(["render"])
  })
})

describe("commit-order", () => {
  it("writes native edits back without rendering the component", async ({ monitor }) => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const value = Signal("first")

    const App = () => {
      log.push("render")

      return (
        <input
          aria-label="Message"
          value={value}
          onInput={(event: Event) => value.write((event.currentTarget as HTMLInputElement).value)}
        />
      )
    }

    const { unmount } = render(<App />)

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("first")
    expect(value.read(monitor)).toBe("first")
    expect(log).toStrictEqual(["render"])

    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

    await user.clear(input)
    await user.type(input, "edited")

    expect(value.read(monitor)).toBe("edited")
    expect(input.value).toBe("edited")
    expect(log).toStrictEqual(["render"])

    unmount()
  })
})
