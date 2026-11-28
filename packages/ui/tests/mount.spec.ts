import { Signal } from "@owanturist/signal"

import { component, div, mount, read, useEffect } from "../src"

import { text } from "./helpers"

it("flushes only its own renders and effects when roots share signals", () => {
  const log: Array<string> = []

  const count = Signal(0)
  const source = Signal(0)

  const Counter = component((label: string) => {
    const value = read(count)

    log.push(`render:${label}:${value}`)
    useEffect(
      (monitor) => {
        const current = source.read(monitor)

        log.push(`start:${label}:${value}:${current}`)

        return () => {
          log.push(`stop:${label}:${value}:${current}`)
        }
      },
      [label, value],
      "effect",
    )

    return div({}, [label, ":", value])
  })

  const first = mount(div({}, [Counter("first")]))

  expect(text(first)).toBe("first:0")
  expect(log).toStrictEqual(["render:first:0", "start:first:0:0"])

  const second = mount(div({}, [Counter("second")]))

  expect(text(second)).toBe("second:0")
  expect(log).toStrictEqual([
    "render:first:0",
    "start:first:0:0",
    "render:second:0",
    "start:second:0:0",
  ])

  log.length = 0
  count.write(1)
  source.write(1)
  first.flush()

  expect(text(first)).toBe("first:1")
  expect(text(second)).toBe("second:0")
  expect(log).toStrictEqual(["render:first:1", "stop:first:0:0", "start:first:1:1"])

  second.flush()

  expect(text(second)).toBe("second:1")
  expect(log).toStrictEqual([
    "render:first:1",
    "stop:first:0:0",
    "start:first:1:1",
    "render:second:1",
    "stop:second:0:0",
    "start:second:1:1",
  ])

  log.length = 0
  source.write(2)
  second.flush()

  expect(log).toStrictEqual(["stop:second:1:1", "start:second:1:2"])

  first.flush()

  expect(log).toStrictEqual([
    "stop:second:1:1",
    "start:second:1:2",
    "stop:first:1:1",
    "start:first:1:2",
  ])

  first.unmount()
  second.unmount()
})

it("updates independent roots automatically in microtasks", async () => {
  const log: Array<string> = []

  const count = Signal(0)

  const Counter = component((label: string) => {
    const value = read(count)

    useEffect(
      () => {
        log.push(`${label}:${value}`)
      },
      [label, value],
      "effect",
    )

    return div({}, [value])
  })

  const first = mount(Counter("first"))

  expect(text(first)).toBe("0")
  expect(log).toStrictEqual(["first:0"])

  const second = mount(Counter("second"))

  expect(text(second)).toBe("0")
  expect(log).toStrictEqual(["first:0", "second:0"])

  count.write(1)
  expect(text(first)).toBe("0")
  expect(text(second)).toBe("0")
  expect(log).toStrictEqual(["first:0", "second:0"])

  await Promise.resolve()

  expect(text(first)).toBe("1")
  expect(text(second)).toBe("1")
  expect(log).toStrictEqual(["first:0", "second:0", "first:1", "second:1"])

  first.unmount()
  second.unmount()
})

it("unmounts pending renders and effects without affecting another root", async () => {
  const log: Array<string> = []

  const count = Signal(0)
  const source = Signal(0)

  const Counter = component((label: string) => {
    const value = read(count)

    log.push(`render:${label}:${value}`)
    useEffect(
      (monitor) => {
        const current = source.read(monitor)

        log.push(`start:${label}:${current}`)

        return () => {
          log.push(`stop:${label}:${current}`)
        }
      },
      [label],
      "effect",
    )

    return div({}, [value])
  })

  const first = mount(Counter("first"))

  expect(text(first)).toBe("0")
  expect(log).toStrictEqual(["render:first:0", "start:first:0"])

  const second = mount(Counter("second"))

  expect(text(second)).toBe("0")
  expect(log).toStrictEqual([
    "render:first:0",
    "start:first:0",
    "render:second:0",
    "start:second:0",
  ])

  log.length = 0
  count.write(1)
  source.write(1)
  first.unmount()
  first.flush()

  expect(first.tree()).toBeNull()
  expect(text(second)).toBe("0")
  expect(log).toStrictEqual(["stop:first:0"])

  second.flush()

  expect(text(second)).toBe("1")
  expect(log).toStrictEqual(["stop:first:0", "render:second:1", "stop:second:0", "start:second:1"])

  // already queued microtasks must not revive an unmounted root or repeat flushed work
  await Promise.resolve()

  expect(first.tree()).toBeNull()
  expect(text(second)).toBe("1")
  expect(log).toStrictEqual(["stop:first:0", "render:second:1", "stop:second:0", "start:second:1"])

  second.unmount()
})

it("keeps another root's pending work when one root exceeds the update limit", () => {
  const log: Array<number> = []

  const runaway = Signal(0)
  const count = Signal(0)

  const Broken = component(() => {
    const value = read(runaway)

    if (value > 0) {
      runaway.write(value + 1)
    }

    return div({}, [value])
  })

  const Counter = component(() => {
    useEffect(
      (monitor) => {
        log.push(count.read(monitor))
      },
      [],
      "effect",
    )

    return div({}, [read(count)])
  })

  const broken = mount(Broken())

  expect(text(broken)).toBe("0")
  expect(log).toStrictEqual([])

  const healthy = mount(Counter())

  expect(text(healthy)).toBe("0")
  expect(log).toStrictEqual([0])

  runaway.write(1)
  count.write(1)

  expect(() => broken.flush()).toThrow("Too many renders")
  expect(text(healthy)).toBe("0")
  expect(log).toStrictEqual([0])

  healthy.flush()

  expect(text(healthy)).toBe("1")
  expect(log).toStrictEqual([0, 1])

  broken.unmount()
  healthy.unmount()
})
