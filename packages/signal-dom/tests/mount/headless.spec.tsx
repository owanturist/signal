// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

import { UPDATE_LIMIT_ERROR } from "../fixtures/errors"
import { text } from "../helpers"

describe("independent-roots", () => {
  it("settles only the selected root's renders and effects", async () => {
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
    const firstUpdate = act(first, () => {
      count.write(1)
      source.write(1)
    })

    expect(text(first)).toBe("first:1")
    expect(text(second)).toBe("second:0")
    expect(log).toStrictEqual(["render:first:1", "stop:first:0:0", "start:first:1:1"])

    await Promise.all([firstUpdate, act(second)])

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
    const secondUpdate = act(second, () => {
      source.write(2)
    })

    expect(log).toStrictEqual(["stop:second:1:1", "start:second:1:2"])

    await Promise.all([secondUpdate, act(first)])

    expect(log).toStrictEqual([
      "stop:second:1:1",
      "start:second:1:2",
      "stop:first:1:1",
      "start:first:1:2",
    ])

    first.unmount()
    second.unmount()
  })

  it("updates all subscribed roots automatically in microtasks", async () => {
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

  it("keeps another root's pending work when one root exceeds the update limit", async () => {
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

    const brokenUpdate = expect(
      act(broken, () => {
        runaway.write(1)
        count.write(1)
      }),
    ).rejects.toThrow(UPDATE_LIMIT_ERROR)
    expect(text(healthy)).toBe("0")
    expect(log).toStrictEqual([0])

    await Promise.all([brokenUpdate, act(healthy)])

    expect(text(healthy)).toBe("1")
    expect(log).toStrictEqual([0, 1])

    broken.unmount()
    healthy.unmount()
  })
})

describe("unmount", () => {
  it("ignores repeated unmount and actions after disposal", async () => {
    const log: Array<string> = []

    const source = Signal(0)

    const App = () => {
      log.push(`render:${use(source)}`)

      return null
    }

    const root = mount(<App />)

    expect(text(root)).toBe("")
    expect(log).toStrictEqual(["render:0"])

    root.unmount()
    root.unmount()
    await act(root, () => source.write(1))

    expect(text(root)).toBe("")
    expect(log).toStrictEqual(["render:0"])
  })
})
