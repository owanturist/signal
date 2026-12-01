import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("retains object identity and mutations across renders", () => {
  const tick = Signal(0)
  const refs: Array<{ current: number }> = []

  const App = () => {
    use(tick)

    const ref = useRef({ current: 0 })

    expectTypeOf(ref).toEqualTypeOf<{ current: number }>()
    ref.current += 1
    refs.push(ref)

    return <div>{ref.current}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(refs).toHaveLength(1)
  expect(refs[0]).toStrictEqual({ current: 1 })

  act(root, () => {
    tick.write(1)
  })

  expect(text(root)).toBe("2")
  expect(refs).toHaveLength(2)
  expect(refs[0]).toBe(refs[1])

  root.unmount()
})

it.each([0, false, "", null, undefined, 42])(
  "retains %s when later arguments change",
  (initial) => {
    const input = Signal<unknown>(initial)
    const values: Array<unknown> = []

    const App = () => {
      values.push(useRef(use(input)))

      return null
    }

    const root = mount(<App />)

    expect(values).toStrictEqual([initial])

    act(root, () => {
      input.write("changed")
    })
    expect(values).toStrictEqual([initial, initial])

    root.unmount()
  },
)
