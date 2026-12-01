// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("retains its lifetime when sibling ref hooks change", () => {
  const log: Array<string> = []

  const value = Signal(0)
  const hasRef = Signal(true)
  const hasEffect = Signal(true)

  const App = () => {
    const current = use(value)
    const retained = use(hasRef)
      ? useRef(() => {
          log.push(`init:${current}`)

          return current
        })
      : "empty"

    if (use(hasEffect)) {
      useEffect(() => {
        log.push(`start:${current}`)

        return () => {
          log.push(`stop:${current}`)
        }
      }, [current])
    }

    return <div>{retained}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0"])

  act(root, () => {
    value.write(1)
  })

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1"])

  act(root, () => {
    hasEffect.write(false)
  })

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1"])

  act(root, () => {
    hasEffect.write(true)
  })

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1", "start:1"])

  act(root, () => {
    hasRef.write(false)
  })

  expect(text(root)).toBe("empty")
  expect(log).toStrictEqual(["init:0", "start:0", "stop:0", "start:1", "stop:1", "start:1"])

  act(root, () => {
    hasRef.write(true)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual([
    "init:0",
    "start:0",
    "stop:0",
    "start:1",
    "stop:1",
    "start:1",
    "init:1",
  ])

  root.unmount()

  expect(text(root)).toBe("")
  expect(log).toStrictEqual([
    "init:0",
    "start:0",
    "stop:0",
    "start:1",
    "stop:1",
    "start:1",
    "init:1",
    "stop:1",
  ])
})
