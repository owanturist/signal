// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("restores the untracked monitor when a render throws", ({ monitor }) => {
  const source = Signal(1)

  const App = () => {
    use(source)
    throw new Error("render failed")
  }

  expect(() => mount(<App />)).toThrow("render failed")
  expect(use((current) => current)).toBe(monitor)
  expect(use(source)).toBe(1)
})

it("subscribes the component and renders updated values", () => {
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
    count.write(1)
    // Rendering waits until the action finishes.
    expect(text(root)).toBe("0")
  })

  expect(text(root)).toBe("1")
  expect(onRender).toHaveBeenCalledTimes(2)
})
