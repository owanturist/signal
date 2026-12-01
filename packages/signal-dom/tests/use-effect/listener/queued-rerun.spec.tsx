// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("cancels the rerun and cleans up when a later render removes its registration", () => {
  const log: Array<string> = []

  const value = Signal(0)

  const App = () => {
    const current = use(value)

    if (current === 1) {
      value.write(2)
    }

    if (current < 2) {
      useEffect(() => {
        log.push(`start:${current}`)

        return () => {
          log.push(`stop:${current}`)
        }
      }, [current])
    }

    return null
  }

  const root = mount(<App />)
  expect(log).toStrictEqual(["start:0"])

  act(root, () => {
    value.write(1)
  })
  expect(log).toStrictEqual(["start:0", "stop:0"])

  root.unmount()
})

it("cancels a pending rerun when the root unmounts", () => {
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
    source.write(1)
    root.unmount()
  })

  expect(log).toStrictEqual(["start:0", "stop:0"])
})
