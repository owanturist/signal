import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { render, text } from "../helpers"

describe("callback-result", () => {
  it("settles queued output after the callback returns", async () => {
    const count = Signal(0)

    const App = () => <div>{use(count)}</div>

    const root = mount(<App />)

    expect(text(root)).toBe("0")

    const completion = act(root, () => {
      count.write(1)
      expect(text(root)).toBe("0")
    })

    expectTypeOf(completion).toEqualTypeOf<Promise<void>>()
    await completion
    expect(text(root)).toBe("1")

    root.unmount()
  })
})

describe("flush-only", () => {
  it("flushes pending work when called without an action", async () => {
    const count = Signal(0)
    const App = () => <div>{use(count)}</div>
    const view = render(<App />)

    count.write(1)
    expect(view.container).toHaveTextContent("0")

    await act(view.root)
    expect(view.container).toHaveTextContent("1")

    count.write(2)
    expect(view.container).toHaveTextContent("1")

    await view.act()
    expect(view.container).toHaveTextContent("2")
  })
})

describe("callback-failure", () => {
  it("propagates the error and allows later actions", async () => {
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
        throw failure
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
  it("preserves a synchronous callback failure when scheduled work also fails", async () => {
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

    await expect(
      act(() => {
        broken.write(true)
        throw callbackFailure
      }),
    ).rejects.toBe(callbackFailure)
  })
})
