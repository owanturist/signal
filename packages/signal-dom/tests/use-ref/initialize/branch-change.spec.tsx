import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("initializes afresh after switching away and back", () => {
  const log: Array<string> = []

  const active = Signal(true)
  const input = Signal("first")

  const App = () => {
    if (use(active)) {
      const value = useRef(() => {
        const current = use(input)
        log.push(`init:${current}`)

        return current
      })

      return <div>{value}</div>
    }
    return <div>inactive</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["init:first"])

  act(root, () => {
    active.write(false)
    input.write("second")
  })

  expect(text(root)).toBe("inactive")
  expect(log).toStrictEqual(["init:first"])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("second")
  expect(log).toStrictEqual(["init:first", "init:second"])

  root.unmount()
})
