// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

it("keeps the active run when a sibling ref is removed and reintroduced", () => {
  const log: Array<string> = []

  const hasRef = Signal(true)

  const App = () => {
    if (use(hasRef)) {
      useRef(() => 0)
    }

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start"])

  act(root, () => {
    hasRef.write(false)
  })

  expect(log).toStrictEqual(["start"])

  act(root, () => {
    hasRef.write(true)
  })

  expect(log).toStrictEqual(["start"])

  root.unmount()
})
