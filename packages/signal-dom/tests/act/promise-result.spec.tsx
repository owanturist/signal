import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render, text } from "../helpers"

describe("callback-result", () => {
  it("waits for the result before settling queued updates", async () => {
    const log: Array<string> = []

    const count = Signal(0)

    const App = () => {
      const value = use(count)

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
})

describe("while-pending", () => {
  it("continues rendering before the action settles", async () => {
    const count = Signal(0)

    const App = () => <div>{use(count)}</div>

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
    const pending = deferred<void>()

    const App = () => {
      if (use(count) === 1) {
        throw failure
      }

      return <div>ready</div>
    }

    const { act } = render(<App />)

    expect(screen.getByText("ready")).toBeInTheDocument()

    const first = act(async () => undefined)
    const second = act(async () => {
      await pending.promise
      count.write(1)
    })

    await first
    pending.resolve()

    await expect(second).rejects.toBe(failure)
  })
})

describe("callback-failure", () => {
  it("propagates the rejection and allows later actions", async () => {
    const log: Array<string> = []

    const failure = new Error("action failed")
    const count = Signal(0)

    const App = () => <div>{use(count)}</div>

    const root = mount(<App />)

    expect(text(root)).toBe("0")
    expect(log).toStrictEqual([])

    await expect(
      act(root, () => {
        log.push("action")
        return Promise.reject(failure)
      }),
    ).rejects.toBe(failure)

    expect(text(root)).toBe("0")
    expect(log).toStrictEqual(["action"])

    await act(root, () => {
      count.write(1)
    })

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["action"])

    root.unmount()
  })
})

describe("scheduled-failure", () => {
  it("settles writes before returning an action's rejection", async () => {
    const failure = new Error("action failed")
    const value = Signal(0)

    const App = () => <p>{use(value)}</p>

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()

    await expect(
      act(async () => {
        value.write(1)
        await Promise.resolve()
        throw failure
      }),
    ).rejects.toBe(failure)

    expect(screen.getByText("1")).toBeInTheDocument()
  })

  it("preserves the callback rejection when scheduled work also fails", async () => {
    const callbackFailure = new Error("action failed")
    const renderFailure = new Error("render failed")
    const broken = Signal(false)

    const App = () => {
      if (use(broken)) {
        throw renderFailure
      }
      return <p>ready</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("ready")).toBeInTheDocument()

    await expect(
      act(async () => {
        broken.write(true)
        await Promise.resolve()
        throw callbackFailure
      }),
    ).rejects.toBe(callbackFailure)
  })

  it.each(["render", "effect"])(
    "rejects when a scheduled %s fails during an async action",
    async (kind) => {
      const log: Array<string> = []

      const failure = new Error(`${kind} failed`)
      const count = Signal(0)

      const App = () => {
        const value = use(count)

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
})

describe("independent-roots", () => {
  it("captures scheduled errors only from the action's own root", async () => {
    const failure = new Error("first root failed")
    const broken = Signal(false)
    const count = Signal(0)
    const completion = deferred<void>()

    const First = () => {
      if (use(broken)) {
        throw failure
      }
      return <p>first</p>
    }

    const Second = () => <p>{use(count)}</p>

    const first = render(<First />)
    const second = render(<Second />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(screen.getByText("0")).toBeInTheDocument()

    const firstAction = first.act(() => completion.promise)
    const secondAction = second.act(() => completion.promise)
    const rejected = expect(firstAction).rejects.toBe(failure)

    broken.write(true)
    count.write(1)
    await Promise.resolve()
    completion.resolve()

    await rejected
    await expect(secondAction).resolves.toBeUndefined()

    expect(screen.getByText("1")).toBeInTheDocument()
  })
})
