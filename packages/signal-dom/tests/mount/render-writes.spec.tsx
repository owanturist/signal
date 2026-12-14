import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { UPDATE_LIMIT_ERROR } from "../fixtures/errors"
import { text } from "../helpers"

describe("synchronous-writes", () => {
  it("queues another render instead of reentering the current one", async () => {
    const count = Signal(0)

    const App = () => {
      const value = use(count)

      if (value < 3) {
        count.write(value + 1)
      }

      return <div>{value}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("0")

    await act(root)
    expect(text(root)).toBe("3")
  })
})

describe("dependency-change", () => {
  it("rejects a render loop at the update limit", async () => {
    const count = Signal(0)

    const App = () => {
      count.write(use(count) + 1)

      return <div />
    }

    const root = mount(<App />)

    await expect(act(root)).rejects.toThrow(UPDATE_LIMIT_ERROR)

    root.unmount()
  })
})
