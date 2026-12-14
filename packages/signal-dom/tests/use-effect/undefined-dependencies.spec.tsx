// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

describe("component-render", () => {
  it("cleans up and reruns after every render", async () => {
    const log: Array<string> = []

    const tick = Signal(0)

    const App = () => {
      use(tick)
      useEffect(
        () => {
          log.push("start")

          return () => {
            log.push("stop")
          }
        },
        // biome-ignore lint/correctness/useExhaustiveDependencies: undefined deliberately requests a run after every render
        undefined,
      )

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start"])

    await act(root, () => {
      tick.write(1)
      tick.write(2)
    })
    expect(log).toStrictEqual(["start", "stop", "start"])

    root.unmount()
  })
})
