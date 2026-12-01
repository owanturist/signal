// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

describe("effect-callback", () => {
  it("restores the enclosing effect's tracking after mounting a nested root", () => {
    const log: Array<string> = []

    const inner = Signal(0)
    const outer = Signal(10)

    const Inner = () => {
      log.push(`inner:${use(inner)}`)

      return null
    }

    const App = () => {
      log.push("render")
      useEffect(() => {
        const nested = mount(<Inner />)

        log.push(`outer:${use(outer)}`)

        return () => nested.unmount()
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render", "inner:0", "outer:10"])

    act(root, () => {
      outer.write(11)
    })

    expect(log).toStrictEqual(["render", "inner:0", "outer:10", "inner:0", "outer:11"])

    root.unmount()
  })
})
