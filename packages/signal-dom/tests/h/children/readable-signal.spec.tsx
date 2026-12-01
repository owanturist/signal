import { type ReadableSignal, Signal } from "@owanturist/signal"

import { render } from "../../helpers"

describe("update", () => {
  it("coalesces reads into the root microtask", async () => {
    const log: Array<string> = []

    const value = Signal("first")
    const source: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")

        return value.read(monitor)
      },
    }

    const { container } = render(source)

    expect(container).toHaveTextContent("first")
    expect(log).toStrictEqual(["read"])

    value.write("second")
    value.write("third")
    value.write("fourth")

    expect(container).toHaveTextContent("first")
    expect(log).toStrictEqual(["read"])

    await Promise.resolve()

    expect(container).toHaveTextContent("fourth")
    expect(log).toStrictEqual(["read", "read"])
  })
})
