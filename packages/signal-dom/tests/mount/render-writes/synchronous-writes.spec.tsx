// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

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
