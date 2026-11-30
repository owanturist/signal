// @vitest-environment happy-dom

import { type Monitor, Signal } from "@owanturist/signal"
import { act, mount, read, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "./helpers"

it("keeps a lazily initialized value across re-renders", async () => {
  const user = userEvent.setup()
  const tick = Signal(0)
  const init = vi.fn(() => Signal(0))

  const App = () => {
    read(tick)

    const count = useRef(init)

    expectTypeOf(count).toEqualTypeOf<Signal<number>>()

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        count:{read(count)}
      </button>
    )
  }

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("count:0")
  expect(init).toHaveBeenCalledOnce()

  await user.click(screen.getByRole("button", { name: "count:0" }))

  expect(text(root)).toBe("count:1")

  act(() => {
    tick.write(1)
  })
  expect(text(root)).toBe("count:1")
  expect(init).toHaveBeenCalledOnce()

  unmount()
})

it("passes one untracked monitor to the initializer without subscribing the render", ({
  monitor,
}) => {
  const source = Signal(1)
  const tick = Signal(0)
  const onRender = vi.fn()
  const init = vi.fn((monitor: Monitor) => source.read(monitor))

  const App = () => {
    read(tick)
    onRender()

    const value = useRef(init)

    expectTypeOf(value).toEqualTypeOf<number>()

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(source.read(monitor)).toBe(1)
  expect(init).toHaveBeenCalledExactlyOnceWith(monitor)
  expect(onRender).toHaveBeenCalledOnce()

  act(root, () => {
    source.write(2)
  })
  expect(source.read(monitor)).toBe(2)
  expect(onRender).toHaveBeenCalledOnce()
  expect(text(root)).toBe("1")

  act(root, () => {
    tick.write(1)
  })
  expect(onRender).toHaveBeenCalledTimes(2)
  expect(init).toHaveBeenCalledOnce()
  expect(text(root)).toBe("1")

  root.unmount()
})

it("keeps initializer reads untracked and restores render tracking afterwards", ({ monitor }) => {
  const log: Array<string> = []

  const source = Signal(1)
  const tick = Signal(0)

  const App = () => {
    const value = useRef(() => {
      expect(read((current) => current)).toBe(monitor)
      log.push(`init:${read(source)}`)

      return read(source)
    })

    log.push(`render:${read(tick)}`)

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0"])

  act(root, () => {
    source.write(2)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0"])

  act(root, () => {
    tick.write(1)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["init:1", "render:0", "render:1"])

  root.unmount()
})

it("retains refs before an early return and reinitializes refs after it", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const input = Signal("first")
  const tick = Signal(0)

  const App = () => {
    read(tick)

    const retained = useRef(() => {
      log.push("retained")

      return read(input)
    })

    if (!read(active)) {
      return <div>{retained}</div>
    }

    const conditional = useRef(() => {
      log.push("conditional")

      return read(input)
    })

    return (
      <div>
        {retained}:{conditional}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["retained"])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("first:first")
  expect(log).toStrictEqual(["retained", "conditional"])

  act(root, () => {
    input.write("second")
    tick.write(1)
  })

  expect(text(root)).toBe("first:first")
  expect(log).toStrictEqual(["retained", "conditional"])

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["retained", "conditional"])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("first:second")
  expect(log).toStrictEqual(["retained", "conditional", "conditional"])

  root.unmount()
})

it("keeps an explicitly mutable object across re-renders", () => {
  const tick = Signal(0)
  const refs: Array<{ current: number }> = []

  const App = () => {
    read(tick)

    const ref = useRef({ current: 0 })

    expectTypeOf(ref).toEqualTypeOf<{ current: number }>()
    ref.current += 1
    refs.push(ref)

    return <div>{ref.current}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(refs).toHaveLength(1)
  expect(refs[0]).toStrictEqual({ current: 1 })

  act(root, () => {
    tick.write(1)
  })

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

    const App = () => {
      values.push(useRef(read(input)))

      return null
    }

    const root = mount(<App />)

    expect(values).toStrictEqual([initial])

    act(root, () => {
      input.write("changed")
    })
    expect(values).toStrictEqual([initial, initial])

    root.unmount()
  },
)

it("does not call an initializer again when its saved value is undefined", () => {
  const tick = Signal(0)
  const init = vi.fn(() => undefined)

  const App = () => {
    read(tick)
    expect(useRef(init)).toBeUndefined()

    return null
  }

  const root = mount(<App />)

  expect(init).toHaveBeenCalledOnce()

  act(root, () => {
    tick.write(1)
  })
  expect(init).toHaveBeenCalledOnce()

  root.unmount()
})

it("retains a function returned by an initializer without calling the saved function", () => {
  const log: Array<typeof callback> = []

  const tick = Signal(0)
  const callback = vi.fn((value: number) => value + 1)
  const init = vi.fn(() => callback)

  const App = () => {
    read(tick)

    const saved = useRef(init)

    expectTypeOf(saved).toEqualTypeOf<typeof callback>()
    log.push(saved)

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([callback])
  expect(init).toHaveBeenCalledOnce()
  expect(callback).not.toHaveBeenCalled()

  act(root, () => {
    tick.write(1)
  })
  expect(log).toStrictEqual([callback, callback])
  expect(init).toHaveBeenCalledOnce()
  expect(callback).not.toHaveBeenCalled()

  root.unmount()
})

it("starts fresh when a branch switches between refs and effects", () => {
  const log: Array<string> = []

  const isEffect = Signal(false)
  const input = Signal("first")

  const App = () => {
    if (read(isEffect)) {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <div>effect</div>
    }

    const current = read(input)
    const value = useRef(() => {
      log.push(`init:${current}`)

      return current
    })

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["init:first"])

  act(root, () => {
    input.write("second")
  })

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["init:first"])

  act(root, () => {
    isEffect.write(true)
  })

  expect(text(root)).toBe("effect")
  expect(log).toStrictEqual(["init:first", "start"])

  act(root, () => {
    input.write("third")
  })

  expect(text(root)).toBe("effect")
  expect(log).toStrictEqual(["init:first", "start"])

  act(root, () => {
    isEffect.write(false)
  })

  expect(text(root)).toBe("third")
  expect(log).toStrictEqual(["init:first", "start", "init:third", "stop"])

  root.unmount()
})
