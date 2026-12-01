import { Signal } from "@owanturist/signal"
import { act, keyed, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

import { text } from "../../../helpers"

it.each([
  { name: "no keys", firstKey: undefined, secondKey: undefined },
  { name: "the same key", firstKey: "shared", secondKey: "shared" },
  { name: "different keys", firstKey: "first", secondKey: "second" },
])(
  "initializes the new instance before cleaning up the previous one, then starts effects: $name",
  ({ firstKey, secondKey }) => {
    const log: Array<string> = []

    const active = Signal(true)

    const First = () => {
      const value = useRef(() => {
        log.push("init:first")

        return "first"
      })

      useEffect(() => {
        log.push("start:first")

        return () => {
          log.push("stop:first")
        }
      }, [])

      return <div>{value}</div>
    }

    const Second = () => {
      const value = useRef(() => {
        log.push("init:second")

        return "second"
      })

      useEffect(() => {
        log.push("start:second")

        return () => {
          log.push("stop:second")
        }
      }, [])

      return <div>{value}</div>
    }

    const App = () => {
      if (use(active)) {
        return firstKey === undefined ? <First /> : keyed(firstKey, () => <First />)
      }

      return secondKey === undefined ? <Second /> : keyed(secondKey, () => <Second />)
    }

    const root = mount(<App />)

    expect(text(root)).toBe("first")
    expect(log).toStrictEqual(["init:first", "start:first"])

    act(root, () => {
      active.write(false)
    })

    expect(text(root)).toBe("second")
    expect(log).toStrictEqual([
      "init:first",
      "start:first",
      "init:second",
      "stop:first",
      "start:second",
    ])

    act(root, () => {
      active.write(true)
    })

    expect(text(root)).toBe("first")
    expect(log).toStrictEqual([
      "init:first",
      "start:first",
      "init:second",
      "stop:first",
      "start:second",
      "init:first",
      "stop:second",
      "start:first",
    ])

    root.unmount()

    expect(log).toStrictEqual([
      "init:first",
      "start:first",
      "init:second",
      "stop:first",
      "start:second",
      "init:first",
      "stop:second",
      "start:first",
      "stop:first",
    ])
  },
)
