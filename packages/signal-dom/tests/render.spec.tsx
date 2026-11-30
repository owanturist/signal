import { Signal, untracked } from "@owanturist/signal"
import { act, mount, read, snapshot } from "@owanturist/signal-dom"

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

  expect(snapshot(root)).toStrictEqual({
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

  act(root, () => {
    count.write(1)
    // Rendering waits until the action finishes.
    expect(text(root)).toBe("0")
  })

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

  act(root, () => {
    first.write(1)
    second.write(2)
    first.write(3)
  })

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

  act(root, () => {
    unrelated.write(1)
  })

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

  act(root, () => {
    second.write("SECOND")
  })
  expect(onRender).toHaveBeenCalledOnce()

  act(root, () => {
    isFirst.write(false)
  })
  expect(text(root)).toBe("SECOND")
  expect(onRender).toHaveBeenCalledTimes(2)

  // the first branch is no longer rendered, so its signal no longer matters
  act(root, () => {
    first.write("FIRST")
  })
  expect(onRender).toHaveBeenCalledTimes(2)

  act(root, () => {
    second.write("again")
  })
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

  act(root, () => undefined)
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

  act(root, () => {
    root.unmount()
    count.write(1)
  })

  expect(snapshot(root)).toBeNull()
  expect(onRender).toHaveBeenCalledOnce()
})
