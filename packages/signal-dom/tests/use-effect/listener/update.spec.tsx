// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("queues a component render when it writes a signal the component reads", () => {
  const count = Signal(0)

  const App = () => {
    useEffect(() => {
      count.write(1)
    }, [])

    return <div>{use(count)}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")

  act(root, () => undefined)
  expect(text(root)).toBe("1")
})
