// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("tracks effect reads without rerendering the component", () => {
  const log: Array<string> = []

  const source = Signal(0)

  const App = () => {
    log.push("render")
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

  expect(log).toStrictEqual(["render", "start:0"])

  act(root, () => {
    source.write(1)
  })
  expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1"])

  root.unmount()
})
