// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

describe("update", () => {
  it("keeps cleanup reads untracked on rerun", ({ monitor }) => {
    const log: Array<string> = []

    const source = Signal(0)
    const cleanupSource = Signal(10)

    const App = () => {
      log.push("render")
      useEffect(() => {
        log.push(`start:${use(source)}`)

        return () => {
          expect(use((current) => current)).toBe(monitor)
          log.push(`stop:${use(cleanupSource)}`)
        }
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render", "start:0"])

    act(root, () => {
      source.write(1)
    })

    expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

    act(root, () => {
      cleanupSource.write(11)
    })

    expect(log).toStrictEqual(["render", "start:0", "stop:10", "start:1"])

    root.unmount()
  })
})

describe("unmount", () => {
  it("reads the latest value with the untracked monitor during final cleanup", ({ monitor }) => {
    const log: Array<number> = []

    const source = Signal(10)

    const App = () => {
      useEffect(
        () => () => {
          expect(use((current) => current)).toBe(monitor)
          log.push(use(source))
        },
        [],
      )

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual([])

    act(root, () => {
      source.write(11)
    })

    expect(log).toStrictEqual([])

    root.unmount()

    expect(log).toStrictEqual([11])
  })
})
