// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it.each([
  {
    change: "unrelated host render",
    invalidate: (_label: Signal<string>, tick: Signal<number>) => tick.write(1),
    expected: "a",
  },
  {
    change: "dependency change",
    invalidate: (label: Signal<string>, _tick: Signal<number>) => label.write("b"),
    expected: "b",
  },
])(
  "runs once with the latest closure when a signal write coincides with $change",
  ({ invalidate, expected }) => {
    const log: Array<string> = []

    const label = Signal("a")
    const source = Signal(0)
    const tick = Signal(0)

    const App = () => {
      use(tick)
      const current = use(label)

      useEffect(() => {
        const value = use(source)
        log.push(`start:${current}:${value}`)

        return () => {
          log.push(`stop:${current}:${value}`)
        }
      }, [current])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:a:0"])

    act(root, () => {
      source.write(1)
      invalidate(label, tick)
    })

    expect(log).toStrictEqual(["start:a:0", "stop:a:0", `start:${expected}:1`])

    root.unmount()
  },
)
