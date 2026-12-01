// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("cleans up when an early return skips it and starts fresh when called again", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const source = Signal(0)

  const App = () => {
    if (!use(active)) {
      return <div>closed</div>
    }

    useEffect(() => {
      const value = use(source)

      log.push(`start:${value}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [])

    return <div>open</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual([])

  act(root, () => {
    active.write(true)
  })
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0"])

  // no committed render skips the effect during a batched close/reopen
  act(root, () => {
    active.write(false)
    active.write(true)
  })
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0"])

  act(root, () => {
    active.write(false)
  })
  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual(["start:0", "stop:0"])

  // cleanup also disconnects the effect's signal subscriptions
  act(root, () => {
    source.write(1)
  })
  expect(text(root)).toBe("closed")
  expect(log).toStrictEqual(["start:0", "stop:0"])

  act(root, () => {
    active.write(true)
  })
  expect(text(root)).toBe("open")
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

  root.unmount()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1"])
})
