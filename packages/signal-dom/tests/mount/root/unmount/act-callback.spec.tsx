// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, snapshot, use, useEffect } from "@owanturist/signal-dom"

import { text } from "../../../helpers"

it("discards this root's pending work without consuming another root's queue", async () => {
  const log: Array<string> = []

  const count = Signal(0)
  const source = Signal(0)

  const Counter = ({ label }: { label: string }) => {
    const value = use(count)

    log.push(`render:${label}:${value}`)
    useEffect(() => {
      const current = use(source)

      log.push(`start:${label}:${current}`)

      return () => {
        log.push(`stop:${label}:${current}`)
      }
    }, [label])

    return <div>{value}</div>
  }

  const first = mount(<Counter label="first" />)

  expect(text(first)).toBe("0")
  expect(log).toStrictEqual(["render:first:0", "start:first:0"])

  const second = mount(<Counter label="second" />)

  expect(text(second)).toBe("0")
  expect(log).toStrictEqual([
    "render:first:0",
    "start:first:0",
    "render:second:0",
    "start:second:0",
  ])

  log.length = 0
  act(first, () => {
    count.write(1)
    source.write(1)
    first.unmount()
  })

  expect(snapshot(first)).toBeNull()
  expect(text(second)).toBe("0")
  expect(log).toStrictEqual(["stop:first:0"])

  act(second, () => undefined)

  expect(text(second)).toBe("1")
  expect(log).toStrictEqual(["stop:first:0", "render:second:1", "stop:second:0", "start:second:1"])

  // already queued microtasks must not revive an unmounted root or repeat flushed work
  await Promise.resolve()

  expect(snapshot(first)).toBeNull()
  expect(text(second)).toBe("1")
  expect(log).toStrictEqual(["stop:first:0", "render:second:1", "stop:second:0", "start:second:1"])

  second.unmount()
})
