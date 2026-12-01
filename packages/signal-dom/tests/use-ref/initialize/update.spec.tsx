import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

it("retains undefined without calling the initializer again", () => {
  const tick = Signal(0)
  const init = vi.fn(() => undefined)

  const App = () => {
    use(tick)
    expect(useRef(init)).toBeUndefined()

    return null
  }

  const root = mount(<App />)

  expect(init).toHaveBeenCalledOnce()

  act(root, () => {
    tick.write(1)
  })
  expect(init).toHaveBeenCalledOnce()

  root.unmount()
})

it("retains a returned function without invoking it", () => {
  const log: Array<typeof callback> = []

  const tick = Signal(0)
  const callback = vi.fn((value: number) => value + 1)
  const init = vi.fn(() => callback)

  const App = () => {
    use(tick)

    const saved = useRef(init)

    expectTypeOf(saved).toEqualTypeOf<typeof callback>()
    log.push(saved)

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([callback])
  expect(init).toHaveBeenCalledOnce()
  expect(callback).not.toHaveBeenCalled()

  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual([callback, callback])
  expect(init).toHaveBeenCalledOnce()
  expect(callback).not.toHaveBeenCalled()

  root.unmount()
})
