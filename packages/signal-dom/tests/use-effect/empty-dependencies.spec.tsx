// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

describe("component-render", () => {
  it("keeps the active run after an unrelated component render", async () => {
    const log: Array<string> = []

    const tick = Signal(0)

    const App = () => {
      use(tick)
      log.push("render")
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render", "start"])

    await act(root, () => {
      tick.write(1)
    })

    expect(log).toStrictEqual(["render", "start", "render"])

    root.unmount()
  })
})

describe("signal-write", () => {
  it("tracks effect reads without rerendering the component", async () => {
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

    await act(root, () => {
      source.write(1)
    })
    expect(log).toStrictEqual(["render", "start:0", "stop:0", "start:1"])

    root.unmount()
  })
})
