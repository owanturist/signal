import { Signal } from "@owanturist/signal"
import { act, mount, snapshot, use, useEffect } from "@owanturist/signal-dom"

import { text } from "./helpers"

it("does not call DOM ref callbacks in headless mode", () => {
  const log: Array<Element | null> = []

  const root = mount(
    <div
      ref={(element) => {
        log.push(element)
      }}
    />,
  )

  expect(log).toStrictEqual([])

  root.unmount()

  expect(log).toStrictEqual([])
})

it("flushes only its own renders and effects when roots share signals", () => {
  const log: Array<string> = []

  const count = Signal(0)
  const source = Signal(0)

  const Counter = ({ label }: { label: string }) => {
    const value = use(count)

    log.push(`render:${label}:${value}`)
    useEffect(() => {
      const current = use(source)

      log.push(`start:${label}:${value}:${current}`)

      return () => {
        log.push(`stop:${label}:${value}:${current}`)
      }
    }, [label, value])

    return (
      <div>
        {label}:{value}
      </div>
    )
  }

  const first = mount(
    <div>
      <Counter label="first" />
    </div>,
  )

  expect(text(first)).toBe("first:0")
  expect(log).toStrictEqual(["render:first:0", "start:first:0:0"])

  const second = mount(
    <div>
      <Counter label="second" />
    </div>,
  )

  expect(text(second)).toBe("second:0")
  expect(log).toStrictEqual([
    "render:first:0",
    "start:first:0:0",
    "render:second:0",
    "start:second:0:0",
  ])

  log.length = 0
  act(first, () => {
    count.write(1)
    source.write(1)
  })

  expect(text(first)).toBe("first:1")
  expect(text(second)).toBe("second:0")
  expect(log).toStrictEqual(["render:first:1", "stop:first:0:0", "start:first:1:1"])

  act(second, () => undefined)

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
  act(second, () => {
    source.write(2)
  })

  expect(log).toStrictEqual(["stop:second:1:1", "start:second:1:2"])

  act(first, () => undefined)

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

  const Counter = ({ label }: { label: string }) => {
    const value = use(count)

    useEffect(() => {
      log.push(`${label}:${value}`)
    }, [label, value])

    return <div>{value}</div>
  }

  const first = mount(<Counter label="first" />)

  expect(text(first)).toBe("0")
  expect(log).toStrictEqual(["first:0"])

  const second = mount(<Counter label="second" />)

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

it("keeps another root's pending work when one root exceeds the update limit", () => {
  const log: Array<number> = []

  const runaway = Signal(0)
  const count = Signal(0)

  const Broken = () => {
    const value = use(runaway)

    if (value > 0) {
      runaway.write(value + 1)
    }

    return <div>{value}</div>
  }

  const Counter = () => {
    useEffect(() => {
      log.push(use(count))
    }, [])

    return <div>{use(count)}</div>
  }

  const broken = mount(<Broken />)

  expect(text(broken)).toBe("0")
  expect(log).toStrictEqual([])

  const healthy = mount(<Counter />)

  expect(text(healthy)).toBe("0")
  expect(log).toStrictEqual([0])

  expect(() =>
    act(broken, () => {
      runaway.write(1)
      count.write(1)
    }),
  ).toThrow("Too many renders")
  expect(text(healthy)).toBe("0")
  expect(log).toStrictEqual([0])

  act(healthy, () => undefined)

  expect(text(healthy)).toBe("1")
  expect(log).toStrictEqual([0, 1])

  broken.unmount()
  healthy.unmount()
})
