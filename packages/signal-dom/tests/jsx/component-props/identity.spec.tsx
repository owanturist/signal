// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, snapshot, use, useRef } from "@owanturist/signal-dom"

it.each(["explicit", "spread", "before spread", "after spread"] as const)(
  "treats key as an ordinary prop and retains state: %s",
  (mode) => {
    const log: Array<{ value: string }> = []

    const first = { value: "first" }
    const second = { value: "second" }
    const value = Signal(first)

    const Item = ({ key }: { key: { value: string } }) => {
      log.push(key)

      const initial = useRef(key)

      return (
        <div>
          {key.value}:{initial.value}
        </div>
      )
    }

    const App = () => {
      const key = use(value)
      const props = {}

      switch (mode) {
        case "explicit":
          return <Item key={key} />
        case "spread":
          return <Item {...{ key }} />
        case "before spread":
          return <Item key={key} {...props} />
        case "after spread":
          return <Item {...props} key={key} />
      }
    }

    const root = mount(<App />)

    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: {},
      children: ["first", ":", "first"],
    })
    expect(log).toStrictEqual([first])
    expect(log[0]).toBe(first)

    act(root, () => {
      value.write(second)
    })

    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: {},
      children: ["second", ":", "first"],
    })
    expect(log).toStrictEqual([first, second])
    expect(log[1]).toBe(second)

    root.unmount()
  },
)
