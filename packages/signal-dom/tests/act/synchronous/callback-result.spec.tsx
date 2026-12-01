// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("settles queued output after the callback returns", () => {
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const root = mount(<App />)

  expect(text(root)).toBe("0")

  act(root, () => {
    count.write(1)
    expect(text(root)).toBe("0")
  })

  expect(text(root)).toBe("1")

  root.unmount()
})
