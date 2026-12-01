// @vitest-environment node

import { Signal, untracked } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("ignores writes to explicitly untracked reads", () => {
  const log: Array<number> = []

  const source = Signal(0)
  const tick = Signal(0)

  const App = () => {
    use(tick)
    useEffect(() => {
      log.push(untracked(source))
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([0])

  act(root, () => {
    source.write(1)
  })
  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual([0])

  root.unmount()
})
