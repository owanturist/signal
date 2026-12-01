// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("skips the rerun when the same write removes its registration", () => {
  const log: Array<string> = []

  const value = Signal("on")

  const App = () => {
    const current = use(value)

    if (current) {
      useEffect(() => {
        log.push(`start:${use(value)}`)

        return () => {
          log.push("stop")
        }
      }, [])
    }

    return <div />
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:on"])

  act(root, () => {
    value.write("")
  })

  expect(log).toStrictEqual(["start:on", "stop"])
})
