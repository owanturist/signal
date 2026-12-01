// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("renders automatically without an explicit action", async () => {
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const root = mount(<App />)

  expect(text(root)).toBe("0")

  count.write(1)
  await Promise.resolve()

  expect(text(root)).toBe("1")
})
