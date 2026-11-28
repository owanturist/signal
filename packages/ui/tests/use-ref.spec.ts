import { type Monitor, Signal } from "@owanturist/signal"

import { button, component, div, mount, read, useEffect, useRef } from "../src"

import { click, text } from "./helpers"

it("keeps a lazily initialized value across re-renders", () => {
  const tick = Signal(0)
  const init = vi.fn(() => Signal(0))

  const App = component(() => {
    read(tick)

    const count = useRef(init, "count")

    expectTypeOf(count).toEqualTypeOf<Signal<number>>()

    return button(
      {
        onClick: () => count.write((value) => value + 1),
      },
      ["count:", read(count)],
    )
  })

  const root = mount(App())

  expect(text(root)).toBe("count:0")
  expect(init).toHaveBeenCalledOnce()

  click(root, "count:0")
  root.flush()
  expect(text(root)).toBe("count:1")

  tick.write(1)
  root.flush()
  expect(text(root)).toBe("count:1")
  expect(init).toHaveBeenCalledOnce()

  root.unmount()
})

it("passes one untracked monitor to the initializer without subscribing the render", ({
  monitor,
}) => {
  const source = Signal(1)
  const tick = Signal(0)
  const onRender = vi.fn()
  const init = vi.fn((monitor: Monitor) => source.read(monitor))

  const App = component(() => {
    read(tick)
    onRender()

    const value = useRef(init, "value")

    expectTypeOf(value).toEqualTypeOf<number>()

    return div({}, [value])
  })

  const root = mount(App())

  expect(text(root)).toBe("1")
  expect(source.read(monitor)).toBe(1)
  expect(init).toHaveBeenCalledExactlyOnceWith(monitor)
  expect(onRender).toHaveBeenCalledOnce()

  source.write(2)
  root.flush()
  expect(source.read(monitor)).toBe(2)
  expect(onRender).toHaveBeenCalledOnce()
  expect(text(root)).toBe("1")

  tick.write(1)
  root.flush()
  expect(onRender).toHaveBeenCalledTimes(2)
  expect(init).toHaveBeenCalledOnce()
  expect(text(root)).toBe("1")

  root.unmount()
})

it("keeps initializer reads untracked and restores render tracking afterwards", ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)
  const tick = Signal(0)

  const App = component(() => {
    const value = useRef(() => {
      expect(read((current) => current)).toBe(monitor)
      log.push(`init:${read(source)}`)

      return read(source)
    }, "value")

    log.push(`render:${read(tick)}`)

    return div({}, [value])
  })

  const root = mount(App())

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0"])

  source.write(2)
  root.flush()

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0"])

  tick.write(1)
  root.flush()

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0", "render:1"])

  root.unmount()
})

it("lives while its branch renders, even after an early return", () => {
  const isOpen = Signal(false)
  const init = vi.fn(() => Signal("draft"))

  const App = component(() => {
    if (!read(isOpen)) {
      return div({}, ["closed"])
    }

    const draft = useRef(init, "draft")

    return button({ onClick: () => draft.write("edited") }, [read(draft)])
  })

  const root = mount(App())

  expect(text(root)).toBe("closed")
  expect(init).not.toHaveBeenCalled()

  isOpen.write(true)
  root.flush()
  expect(text(root)).toBe("draft")

  click(root, "draft")
  root.flush()
  expect(text(root)).toBe("edited")

  isOpen.write(false)
  root.flush()
  expect(text(root)).toBe("closed")

  // entering the branch again starts fresh
  isOpen.write(true)
  root.flush()
  expect(text(root)).toBe("draft")
  expect(init).toHaveBeenCalledTimes(2)

  root.unmount()
})

it("keeps an explicitly mutable object across re-renders", () => {
  const tick = Signal(0)
  const refs: Array<{ current: number }> = []

  const App = component(() => {
    read(tick)

    const ref = useRef({ current: 0 }, "ref")

    expectTypeOf(ref).toEqualTypeOf<{ current: number }>()
    ref.current += 1
    refs.push(ref)

    return div({}, [ref.current])
  })

  const root = mount(App())

  expect(text(root)).toBe("1")
  expect(refs).toHaveLength(1)
  expect(refs[0]).toStrictEqual({ current: 1 })

  tick.write(1)
  root.flush()

  expect(text(root)).toBe("2")
  expect(refs).toHaveLength(2)
  expect(refs[0]).toBe(refs[1])

  root.unmount()
})

it.each([0, false, "", null, undefined, 42])(
  "keeps the direct initial value %s when later arguments change",
  (initial) => {
    const input = Signal<unknown>(initial)
    const values: Array<unknown> = []

    const App = component(() => {
      values.push(useRef(read(input), "value"))

      return null
    })

    const root = mount(App())

    expect(values).toStrictEqual([initial])

    input.write("changed")
    root.flush()
    expect(values).toStrictEqual([initial, initial])

    root.unmount()
  },
)

it("does not call an initializer again when its saved value is undefined", () => {
  const tick = Signal(0)
  const init = vi.fn(() => undefined)

  const App = component(() => {
    read(tick)
    expect(useRef(init, "value")).toBeUndefined()

    return null
  })

  const root = mount(App())

  expect(init).toHaveBeenCalledOnce()

  tick.write(1)
  root.flush()
  expect(init).toHaveBeenCalledOnce()

  root.unmount()
})

it("retains a function returned by an initializer without calling the saved function", () => {
  const log: Array<typeof callback> = []

  const tick = Signal(0)
  const callback = vi.fn((value: number) => value + 1)
  const init = vi.fn(() => callback)

  const App = component(() => {
    read(tick)

    const saved = useRef(init, "callback")

    expectTypeOf(saved).toEqualTypeOf<typeof callback>()
    log.push(saved)

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual([callback])
  expect(init).toHaveBeenCalledOnce()
  expect(callback).not.toHaveBeenCalled()

  tick.write(1)
  root.flush()
  expect(log).toStrictEqual([callback, callback])
  expect(init).toHaveBeenCalledOnce()
  expect(callback).not.toHaveBeenCalled()

  root.unmount()
})

it("starts fresh when a branch switches between hook types sharing an id", () => {
  const log: Array<string> = []

  const isEffect = Signal(false)
  const input = Signal("first")

  const App = component(() => {
    if (read(isEffect)) {
      useEffect(
        () => {
          log.push("start")

          return () => {
            log.push("stop")
          }
        },
        [],
        "value",
      )

      return div({}, ["effect"])
    }

    const current = read(input)
    const value = useRef(() => {
      log.push(`init:${current}`)

      return current
    }, "value")

    return div({}, [value])
  })

  const root = mount(App())

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["init:first"])

  input.write("second")
  root.flush()

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["init:first"])

  isEffect.write(true)
  root.flush()

  expect(text(root)).toBe("effect")
  expect(log).toStrictEqual(["init:first", "start"])

  input.write("third")
  root.flush()

  expect(text(root)).toBe("effect")
  expect(log).toStrictEqual(["init:first", "start"])

  isEffect.write(false)
  root.flush()

  expect(text(root)).toBe("third")
  expect(log).toStrictEqual(["init:first", "start", "init:third", "stop"])

  root.unmount()
})
