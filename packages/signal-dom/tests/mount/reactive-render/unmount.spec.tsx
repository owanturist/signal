// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, snapshot, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("discards queued renders and ignores later writes", () => {
  const count = Signal(0)
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return <div>{use(count)}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(onRender).toHaveBeenCalledOnce()

  act(root, () => {
    root.unmount()
    count.write(1)
  })

  expect(snapshot(root)).toBeNull()
  expect(onRender).toHaveBeenCalledOnce()
})
