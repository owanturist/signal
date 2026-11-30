import { Signal, untracked } from "@owanturist/signal"
import { mount, read } from "@owanturist/signal-dom"

import { text } from "./helpers"

it("renders host nodes and text, skipping null and booleans", () => {
  const App = () => (
    <div id="app">
      hello <span>world</span>
      {null}
      {false}
      {undefined}
      {1}
    </div>
  )

  const root = mount(<App />)

  expect(root.tree()).toStrictEqual({
    tag: "div",
    props: { id: "app" },
    children: ["hello ", { tag: "span", props: {}, children: ["world"] }, "1"],
  })
})

it("re-renders when a signal it reads changes", () => {
  const count = Signal(0)
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return <div>{read(count)}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(onRender).toHaveBeenCalledOnce()

  count.write(1)
  // the render waits for a microtask, or for an explicit flush
  expect(text(root)).toBe("0")

  root.flush()
  expect(text(root)).toBe("1")
  expect(onRender).toHaveBeenCalledTimes(2)
})

it("re-renders in a microtask on its own", async () => {
  const count = Signal(0)

  const App = () => <div>{read(count)}</div>

  const root = mount(<App />)

  expect(text(root)).toBe("0")

  count.write(1)
  await Promise.resolve()

  expect(text(root)).toBe("1")
})

it("renders once for several writes", () => {
  const first = Signal(0)
  const second = Signal(0)
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return (
      <div>
        {read(first)}
        {read(second)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("00")
  expect(onRender).toHaveBeenCalledOnce()

  first.write(1)
  second.write(2)
  first.write(3)
  root.flush()

  expect(text(root)).toBe("32")
  expect(onRender).toHaveBeenCalledTimes(2)
})

it("does not re-render for a signal it did not read", () => {
  const tracked = Signal(0)
  const unrelated = Signal(0)
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return <div>{read(tracked)}</div>
  }

  const root = mount(<App />)

  expect(onRender).toHaveBeenCalledOnce()

  unrelated.write(1)
  root.flush()

  expect(onRender).toHaveBeenCalledOnce()
})

it("does not re-render for an untracked signal read during render", () => {
  const log: Array<string> = []

  const tracked = Signal(0)
  const unrelated = Signal(0)

  const App = () => {
    log.push("render")

    return (
      <div>
        {read(tracked)}
        {untracked(unrelated)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("00")
  expect(log).toStrictEqual(["render"])

  unrelated.write(1)
  root.flush()

  expect(text(root)).toBe("00")
  expect(log).toStrictEqual(["render"])

  tracked.write(1)
  root.flush()

  expect(text(root)).toBe("11")
  expect(log).toStrictEqual(["render", "render"])

  root.unmount()
})

it("tracks only the signals of the branch it rendered", () => {
  const isFirst = Signal(true)
  const first = Signal("first")
  const second = Signal("second")
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return <div>{read(isFirst) ? read(first) : read(second)}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("first")
  expect(onRender).toHaveBeenCalledOnce()

  second.write("SECOND")
  root.flush()
  expect(onRender).toHaveBeenCalledOnce()

  isFirst.write(false)
  root.flush()
  expect(text(root)).toBe("SECOND")
  expect(onRender).toHaveBeenCalledTimes(2)

  // the first branch is no longer rendered, so its signal no longer matters
  first.write("FIRST")
  root.flush()
  expect(onRender).toHaveBeenCalledTimes(2)

  second.write("again")
  root.flush()
  expect(text(root)).toBe("again")
  expect(onRender).toHaveBeenCalledTimes(3)
})

it("settles writes made during a render after the render", () => {
  const count = Signal(0)

  const App = () => {
    const value = read(count)

    if (value < 3) {
      count.write(value + 1)
    }

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")

  root.flush()
  expect(text(root)).toBe("3")
})

it("stops re-rendering after unmount", () => {
  const count = Signal(0)
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return <div>{read(count)}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(onRender).toHaveBeenCalledOnce()

  root.unmount()
  count.write(1)
  root.flush()

  expect(root.tree()).toBeNull()
  expect(onRender).toHaveBeenCalledOnce()
})
