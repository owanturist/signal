// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import { act, mount, read, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render, text } from "./helpers"

it("awaits an asynchronous action before settling its updates", async () => {
  const log: Array<string> = []

  const count = Signal(0)

  const App = () => {
    const value = read(count)

    log.push(`render:${value}`)
    useEffect(() => {
      log.push(`effect:${value}`)
    }, [value])

    return <div>{value}</div>
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByText("0")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0", "effect:0"])

  const completion = act(async () => {
    log.push("action:start")
    await Promise.resolve()
    count.write(1)
    log.push("action:end")
  })

  expect(screen.getByText("0")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0", "effect:0", "action:start"])

  await completion

  expect(screen.getByText("1")).toBeInTheDocument()
  expect(log).toStrictEqual([
    "render:0",
    "effect:0",
    "action:start",
    "action:end",
    "render:1",
    "effect:1",
  ])

  unmount()
})

it.each(["synchronous", "asynchronous"])("propagates a failed %s action", async (kind) => {
  const log: Array<string> = []

  const failure = new Error("action failed")
  const count = Signal(0)

  const App = () => <div>{read(count)}</div>

  const fail = () => {
    log.push("action")
    throw failure
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual([])

  if (kind === "asynchronous") {
    await expect(act(root, async () => fail())).rejects.toBe(failure)
  } else {
    expect(() => act(root, fail)).toThrow(failure)
  }

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["action"])

  act(root, () => {
    count.write(1)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["action"])

  root.unmount()
})

it.each(["render", "effect"])(
  "rejects when a scheduled %s fails during an async action",
  async (kind) => {
    const log: Array<string> = []

    const failure = new Error(`${kind} failed`)
    const count = Signal(0)

    const App = () => {
      const value = read(count)

      log.push(`render:${value}`)

      if (kind === "render" && value === 1) {
        throw failure
      }

      useEffect(() => {
        log.push(`effect:${value}`)

        if (kind === "effect" && value === 1) {
          throw failure
        }
      }, [value])

      return <div>{value}</div>
    }

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0", "effect:0"])

    await expect(
      act(async () => {
        await Promise.resolve()
        count.write(1)
      }),
    ).rejects.toBe(failure)

    expect(log).toStrictEqual(
      kind === "render"
        ? ["render:0", "effect:0", "render:1"]
        : ["render:0", "effect:0", "render:1", "effect:1"],
    )
  },
)

it("keeps rendering while an asynchronous action is pending", async () => {
  const count = Signal(0)

  const App = () => <div>{read(count)}</div>

  const { act } = render(<App />)

  expect(screen.getByText("0")).toBeInTheDocument()

  await act(async () => {
    count.write(1)
    await Promise.resolve()

    expect(screen.getByText("1")).toBeInTheDocument()

    count.write(2)
  })

  expect(screen.getByText("2")).toBeInTheDocument()
})

it("keeps capturing errors for a pending action after an overlapping action completes", async () => {
  const failure = new Error("render failed")
  const count = Signal(0)
  let resume: VoidFunction = () => undefined
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })

  const App = () => {
    if (read(count) === 1) {
      throw failure
    }

    return <div>ready</div>
  }

  const { act } = render(<App />)

  expect(screen.getByText("ready")).toBeInTheDocument()

  const first = act(async () => undefined)
  const second = act(async () => {
    await pending
    count.write(1)
  })

  await first
  resume()

  await expect(second).rejects.toBe(failure)
})
