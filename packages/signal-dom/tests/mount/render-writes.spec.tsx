import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../helpers"

describe("synchronous-writes", () => {
  it("queues another render instead of reentering the current one", () => {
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

    act(root, () => undefined)
    expect(text(root)).toBe("3")
  })
})

describe("dependency-change", () => {
  it("rejects a render loop at the update limit", () => {
    const count = Signal(0)

    const App = () => {
      count.write(use(count) + 1)

      return <div />
    }

    const root = mount(<App />)

    expect(() => act(root, () => undefined)).toThrow(
      new Error(
        "The update limit was reached. Check for signal writes that repeatedly trigger renders, DOM updates, or effects.",
      ),
    )

    root.unmount()
  })
})
