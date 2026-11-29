import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: verifies compiled namespace imports
import * as dom from "@owanturist/signal-dom"
import {
  button,
  component,
  div,
  keyed,
  mount,
  read,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"

import { click, text } from "./helpers"
// biome-ignore lint/performance/noNamespaceImport: verifies imported helper namespaces
import * as hooks from "./fixtures/hooks"
import { useCounter as counter, usePair } from "./fixtures/hooks"

it("preserves refs and effect dependencies supplied through spread arguments", () => {
  const log: Array<number> = []

  const tick = Signal(0)
  const initial = [() => Signal(1)] as const

  const App = component(() => {
    const value = read(tick)
    const count = useRef(...initial)
    const effect = [
      () => {
        log.push(value)
      },
      [value],
    ] as const

    useEffect(...effect)

    return button({ onClick: () => count.write(2) }, [read(count)])
  })

  const root = mount(App())

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual([0])

  click(root, "1")
  root.flush()

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([0])

  tick.write(1)
  root.flush()

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([0, 1])

  root.unmount()
})

it("keeps distinct automatic refs across renders and starts fresh after an early return", () => {
  const log: Array<string> = []

  const active = Signal(true)
  const input = Signal("first")
  const tick = Signal(0)

  const App = component(() => {
    read(tick)

    const retained = useRef(() => {
      log.push("retained")

      return read(input)
    })

    if (!read(active)) {
      return div({}, [retained])
    }

    const conditional = useRef(() => {
      log.push("conditional")

      return read(input)
    })

    return div({}, [retained, ":", conditional])
  })

  const root = mount(App())

  expect(text(root)).toBe("first:first")
  expect(log).toStrictEqual(["retained", "conditional"])

  input.write("second")
  tick.write(1)
  root.flush()

  expect(text(root)).toBe("first:first")
  expect(log).toStrictEqual(["retained", "conditional"])

  active.write(false)
  root.flush()

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["retained", "conditional"])

  active.write(true)
  root.flush()

  expect(text(root)).toBe("first:second")
  expect(log).toStrictEqual(["retained", "conditional", "conditional"])

  root.unmount()
})

it("gives separate scopes to imported aliases and nested custom helpers", () => {
  const App = component(() => {
    const left = counter()
    const [middle, right] = usePair()

    return div({}, [
      button({ onClick: left.increment }, ["left:", read(left.count)]),
      button({ onClick: middle.increment }, ["middle:", read(middle.count)]),
      button({ onClick: right.increment }, ["right:", read(right.count)]),
    ])
  })

  const root = mount(App())

  expect(text(root)).toBe("left:0middle:0right:0")

  click(root, "middle:0")
  root.flush()
  click(root, "right:0")
  root.flush()
  click(root, "right:1")
  root.flush()

  expect(text(root)).toBe("left:0middle:1right:2")

  root.unmount()
})

it("supports namespace imports of hooks and custom helpers", () => {
  const tick = Signal(0)

  const App = component(() => {
    read(tick)

    const label = dom.useRef("count")
    const count = hooks.useCounter(1)
    // biome-ignore lint/complexity/useLiteralKeys: verifies computed string properties
    // biome-ignore lint/performance/noDynamicNamespaceImportAccess: verifies computed string properties
    const other = hooks["useCounter"](2)

    return div({}, [label, ":", read(count.count), ":", read(other.count)])
  })

  const root = mount(App())

  expect(text(root)).toBe("count:1:2")

  tick.write(1)
  root.flush()

  expect(text(root)).toBe("count:1:2")

  root.unmount()
})

it("retains keyed helper state across reorder and resets removed items", () => {
  const items = Signal(["a", "b"])

  const App = component(() =>
    div(
      {},
      read(items).map((label) =>
        keyed(label, () => {
          const count = counter()

          return button({ onClick: count.increment }, [label, ":", read(count.count)])
        }),
      ),
    ),
  )

  const root = mount(App())

  expect(text(root)).toBe("a:0b:0")

  click(root, "b:0")
  root.flush()
  items.write(["b", "a"])
  root.flush()

  expect(text(root)).toBe("b:1a:0")

  items.write(["a"])
  root.flush()

  expect(text(root)).toBe("a:0")

  items.write(["a", "b"])
  root.flush()

  expect(text(root)).toBe("a:0b:0")

  root.unmount()
})

it("still requires item keys when one automatic hook call repeats in a loop", () => {
  const App = component(() => {
    for (const value of [1, 2]) {
      useRef(value)
    }

    return null
  })

  expect(() => mount(App())).toThrow("is used twice in one render")
})

it("scopes helper hooks without keying their returned nodes", () => {
  const log: Array<number | string | undefined> = []

  const Row = component((label: string) => {
    const count = useRef(() => Signal(0))

    return button({ onClick: () => count.write((value) => value + 1) }, [label, ":", read(count)])
  })

  function useRow(label: string) {
    useRef(label)

    return Row(label)
  }

  const App = component(() => {
    const rows = [useRow("a"), useRow("b")]

    log.push(...rows.map((row) => row.key))

    return div({}, rows)
  })

  const root = mount(App())

  expect(text(root)).toBe("a:0b:0")
  expect(log).toStrictEqual([undefined, undefined])

  click(root, "b:0")
  root.flush()

  expect(text(root)).toBe("a:0b:1")

  root.unmount()
})

it("keeps nested built-in and helper arguments independent", () => {
  const input = Signal(1)

  function useValue(value: number) {
    return useRef(value)
  }

  const App = component(() => {
    const first = useRef(useValue(read(input)))
    const second = useValue(useValue(read(input)))

    return div({}, [first, ":", second, ":", read(input)])
  })

  const root = mount(App())

  expect(text(root)).toBe("1:1:1")

  input.write(2)
  root.flush()

  expect(text(root)).toBe("1:1:2")

  root.unmount()
})

it("preserves method receivers and evaluates the callee before arguments exactly once", () => {
  const log: Array<string> = []

  const input = Signal(1)
  const helpers = {
    initial: 3,
    get useValue() {
      log.push("method")

      return function useValue(this: { initial: number }, value: number) {
        log.push("hook")

        return useRef(this.initial + value)
      }
    },
  }

  function receiver() {
    log.push("receiver")

    return helpers
  }

  function argument() {
    log.push("argument")

    return read(input)
  }

  const App = component(() => div({}, [receiver().useValue(argument())]))

  const root = mount(App())

  expect(text(root)).toBe("4")
  expect(log).toStrictEqual(["receiver", "method", "argument", "hook"])

  input.write(2)
  root.flush()

  expect(text(root)).toBe("4")
  expect(log).toStrictEqual([
    "receiver",
    "method",
    "argument",
    "hook",
    "receiver",
    "method",
    "argument",
    "hook",
  ])

  root.unmount()
})

it("runs automatic effects for explicit dependencies and tracked signals", () => {
  const log: Array<string> = []

  const label = Signal("a")
  const source = Signal(0)

  const App = component(() => {
    const current = read(label)

    useEffect(() => {
      const value = read(source)

      log.push(`start:${current}:${value}`)

      return () => {
        log.push(`stop:${current}:${value}`)
      }
    }, [current])

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["start:a:0"])

  source.write(1)
  root.flush()

  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1"])

  label.write("b")
  root.flush()

  expect(log).toStrictEqual(["start:a:0", "stop:a:0", "start:a:1", "stop:a:1", "start:b:1"])

  root.unmount()

  expect(log).toStrictEqual([
    "start:a:0",
    "stop:a:0",
    "start:a:1",
    "stop:a:1",
    "start:b:1",
    "stop:b:1",
  ])
})

it("gives helper effects independent lifetimes", () => {
  const log: Array<string> = []

  const active = Signal(true)

  function useLog(label: string) {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])
  }

  const App = component(() => {
    useLog("a")

    if (read(active)) {
      useLog("b")
    }

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual(["start:a", "start:b"])

  active.write(false)
  root.flush()

  expect(log).toStrictEqual(["start:a", "start:b", "stop:b"])

  active.write(true)
  root.flush()

  expect(log).toStrictEqual(["start:a", "start:b", "stop:b", "start:b"])

  root.unmount()

  expect(log).toStrictEqual(["start:a", "start:b", "stop:b", "start:b", "stop:a", "stop:b"])
})

it("restores helper scopes after a caught error", () => {
  const log: Array<string> = []

  const active = Signal(true)

  function useBroken() {
    throw new Error("helper failed")
  }

  const App = component(() => {
    if (read(active)) {
      try {
        useBroken()
      } catch {
        log.push("caught")
      }
    }

    const value = useRef(() => {
      log.push("init")

      return 1
    })

    return div({}, [value])
  })

  const root = mount(App())

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["caught", "init"])

  active.write(false)
  root.flush()

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["caught", "init"])

  root.unmount()
})

it("supports effects with omitted dependency arrays", () => {
  const log: Array<number> = []

  const tick = Signal(0)

  const App = component(() => {
    const value = read(tick)

    useEffect(() => {
      log.push(value)
    })

    return null
  })

  const root = mount(App())

  expect(log).toStrictEqual([0])

  tick.write(1)
  root.flush()

  expect(log).toStrictEqual([0, 1])

  root.unmount()
})
