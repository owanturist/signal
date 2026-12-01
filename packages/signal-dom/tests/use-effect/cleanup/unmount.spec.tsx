// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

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
