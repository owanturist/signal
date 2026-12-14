import { type ReadableSignal, Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("update", () => {
  it("passes signals through component props unchanged", async () => {
    const log: Array<string> = []

    const value = Signal("first")

    const Input = ({ source }: { source: ReadableSignal<string> }) => {
      expect(source).toBe(value)
      log.push("render")

      return <input aria-label="Message" value={source} />
    }

    const { act, unmount } = render(<Input source={value} />)

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("first")
    expect(log).toStrictEqual(["render"])

    await act(() => {
      value.write("second")
    })

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("second")
    expect(log).toStrictEqual(["render"])

    unmount()
  })
})
