// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, keyed, mount, use, useEffect } from "@owanturist/signal-dom"

it("retains surviving listeners and cleans up only removed items", () => {
  const log: Array<string> = []

  const items = Signal(["a", "b"])

  function useItem(item: string) {
    useEffect(() => {
      log.push(`start:${item}`)

      return () => {
        log.push(`stop:${item}`)
      }
    }, [item])
  }

  const App = () => {
    for (const item of use(items)) {
      keyed(item, () => {
        useItem(item)
      })
    }

    return null
  }

  const root = mount(<App />)
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(root, () => {
    items.write(["b", "a"])
  })
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(root, () => {
    items.write(["b"])
  })
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  root.unmount()
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})
