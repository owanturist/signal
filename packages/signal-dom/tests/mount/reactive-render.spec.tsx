import { Signal, untracked } from "@owanturist/signal"
import { act, mount, snapshot, use } from "@owanturist/signal-dom"

import { render, text } from "../helpers"

describe("synchronous-writes", () => {
  it("coalesces several writes into one render with the final values", () => {
    const first = Signal(0)
    const second = Signal(0)
    const onRender = vi.fn()

    const App = () => {
      onRender()

      return (
        <div>
          {use(first)}
          {use(second)}
        </div>
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("00")
    expect(onRender).toHaveBeenCalledOnce()

    act(root, () => {
      first.write(1)
      second.write(2)
      first.write(3)
    })

    expect(text(root)).toBe("32")
    expect(onRender).toHaveBeenCalledTimes(2)
  })
})

describe("microtask", () => {
  it("renders automatically without an explicit action", async () => {
    const count = Signal(0)

    const App = () => <div>{use(count)}</div>

    const root = mount(<App />)

    expect(text(root)).toBe("0")

    count.write(1)
    await Promise.resolve()

    expect(text(root)).toBe("1")
  })
})

describe("dependency-change", () => {
  it("ignores untracked writes and reads their current value on the next tracked update", () => {
    const log: Array<string> = []

    const tracked = Signal(0)
    const unrelated = Signal(0)

    const App = () => {
      log.push("render")

      return (
        <div>
          {use(tracked)}
          {untracked(unrelated)}
        </div>
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("00")
    expect(log).toStrictEqual(["render"])

    act(root, () => {
      unrelated.write(1)
    })

    expect(text(root)).toBe("00")
    expect(log).toStrictEqual(["render"])

    act(root, () => {
      tracked.write(1)
    })

    expect(text(root)).toBe("11")
    expect(log).toStrictEqual(["render", "render"])

    root.unmount()
  })
})

describe("unmount", () => {
  it("discards queued renders and ignores later writes", () => {
    const count = Signal(0)
    const onRender = vi.fn()

    const App = () => {
      onRender()

      return <div>{use(count)}</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("0")
    expect(onRender).toHaveBeenCalledOnce()

    act(root, () => {
      root.unmount()
      count.write(1)
    })

    expect(snapshot(root)).toBeNull()
    expect(onRender).toHaveBeenCalledOnce()
  })
})

describe("independent-roots", () => {
  it("settles only the selected root's DOM updates", () => {
    const count = Signal(0)

    const App = () => <div>{use(count)}</div>

    const first = render(<App />)

    expect(first.container).toHaveTextContent("0")

    const second = render(<App />)

    expect(second.container).toHaveTextContent("0")

    first.act(() => {
      count.write(1)
    })

    expect(first.container).toHaveTextContent("1")
    expect(second.container).toHaveTextContent("0")

    second.act(() => undefined)

    expect(second.container).toHaveTextContent("1")

    first.unmount()

    expect(first.container.childNodes).toHaveLength(0)
    expect(second.container).toHaveTextContent("1")

    second.unmount()
  })
})
