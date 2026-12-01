// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("cleans the active run and disconnects its signal subscriptions", () => {
  const log: Array<string> = []

  const source = Signal(0)

  const App = () => {
    useEffect(() => {
      const value = use(source)
      log.push(`start:${value}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:0"])

  act(root, () => {
    root.unmount()
    source.write(1)
  })

  expect(log).toStrictEqual(["start:0", "stop:0"])
})
