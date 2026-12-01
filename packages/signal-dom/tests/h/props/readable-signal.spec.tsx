import { type ReadableSignal, Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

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
