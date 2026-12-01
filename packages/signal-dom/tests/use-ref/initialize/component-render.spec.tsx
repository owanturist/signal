import { type Monitor, Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("passes exactly one untracked monitor without subscribing the component", ({ monitor }) => {
  const source = Signal(1)
  const tick = Signal(0)
  const onRender = vi.fn()
  const init = vi.fn((monitor: Monitor) => source.read(monitor))

  const App = () => {
    use(tick)
    onRender()

    const value = useRef(init)

    expectTypeOf(value).toEqualTypeOf<number>()

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(source.read(monitor)).toBe(1)
  expect(init).toHaveBeenCalledExactlyOnceWith(monitor)
  expect(onRender).toHaveBeenCalledOnce()

  act(root, () => {
    source.write(2)
  })
  expect(source.read(monitor)).toBe(2)
  expect(onRender).toHaveBeenCalledOnce()
  expect(text(root)).toBe("1")

  act(root, () => {
    tick.write(1)
  })
  expect(onRender).toHaveBeenCalledTimes(2)
  expect(init).toHaveBeenCalledOnce()
  expect(text(root)).toBe("1")

  root.unmount()
})
