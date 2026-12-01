// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("replaces signal subscriptions when explicit dependencies select a different source", () => {
  const log: Array<number> = []

  const first = Signal(0)
  const second = Signal(10)
  const selection = Signal(true)

  const App = () => {
    const source = use(selection) ? first : second

    useEffect(() => {
      log.push(use(source))
    }, [source])

    return null
  }

  const root = mount(<App />)
  expect(log).toStrictEqual([0])

  act(root, () => {
    selection.write(false)
  })
  expect(log).toStrictEqual([0, 10])

  act(root, () => {
    first.write(1)
  })
  expect(log).toStrictEqual([0, 10])

  act(root, () => {
    second.write(11)
  })
  expect(log).toStrictEqual([0, 10, 11])

  root.unmount()
})
