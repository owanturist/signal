// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("cancels the first run when a pending render removes its registration", () => {
  const log: Array<string> = []

  const value = Signal(0)

  const App = () => {
    const current = use(value)

    if (current === 1) {
      value.write(2)
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])
    }

    return <div>{current}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual([])

  act(root, () => {
    value.write(1)
  })

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([])

  root.unmount()
})
