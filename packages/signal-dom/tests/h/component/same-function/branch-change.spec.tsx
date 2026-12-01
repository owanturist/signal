import { Signal } from "@owanturist/signal"
import { act, keyed, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

import { text } from "../../../helpers"

it.each([
  { name: "no key", key: undefined },
  { name: "the same key", key: "shared" },
])("retains initialization and effects with $name", ({ key }) => {
  const log: Array<string> = []

  const active = Signal(true)

  const Child = ({ label }: { label: string }) => {
    const initial = useRef(() => {
      log.push("init")

      return label
    })

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return (
      <div>
        {label}:{initial}
      </div>
    )
  }

  const App = () => {
    if (use(active)) {
      return key === undefined ? (
        <Child label="active" />
      ) : (
        keyed(key, () => <Child label="active" />)
      )
    }

    return key === undefined ? (
      <Child label="inactive" />
    ) : (
      keyed(key, () => <Child label="inactive" />)
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("active:active")
  expect(log).toStrictEqual(["init", "start"])

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("inactive:active")
  expect(log).toStrictEqual(["init", "start"])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("active:active")
  expect(log).toStrictEqual(["init", "start"])

  root.unmount()

  expect(log).toStrictEqual(["init", "start", "stop"])
})
