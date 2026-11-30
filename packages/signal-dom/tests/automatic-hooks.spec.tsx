// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: verifies compiled namespace imports
import * as dom from "@owanturist/signal-dom"
import { act, mount, read, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "./helpers"
// biome-ignore lint/performance/noNamespaceImport: verifies imported helper namespaces
import * as hooks from "./fixtures/hooks"
import { useCounter as counter, usePair } from "./fixtures/hooks"

it("preserves refs and effect dependencies supplied through spread arguments", async () => {
  const log: Array<number> = []

  const user = userEvent.setup()
  const tick = Signal(0)
  const initial = [() => Signal(1)] as const

  const App = () => {
    const value = read(tick)
    const count = useRef(...initial)
    const effect = [
      () => {
        log.push(value)
      },
      [value],
    ] as const

    useEffect(...effect)

    return (
      <button type="button" onClick={() => count.write(2)}>
        {read(count)}
      </button>
    )
  }

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual([0])

  await user.click(screen.getByRole("button", { name: "1" }))

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([0])

  act(() => {
    tick.write(1)
  })

  expect(text(root)).toBe("2")
  expect(log).toStrictEqual([0, 1])

  unmount()
})

it("gives separate scopes to imported aliases and nested custom helpers", async () => {
  const user = userEvent.setup()
  const App = () => {
    const left = counter()
    const [middle, right] = usePair()

    return (
      <div>
        <button type="button" onClick={left.increment}>
          left:{read(left.count)}
        </button>
        <button type="button" onClick={middle.increment}>
          middle:{read(middle.count)}
        </button>
        <button type="button" onClick={right.increment}>
          right:{read(right.count)}
        </button>
      </div>
    )
  }

  const { root, unmount } = render(<App />)

  expect(text(root)).toBe("left:0middle:0right:0")

  await user.click(screen.getByRole("button", { name: "middle:0" }))
  await user.click(screen.getByRole("button", { name: "right:0" }))
  await user.click(screen.getByRole("button", { name: "right:1" }))

  expect(text(root)).toBe("left:0middle:1right:2")

  unmount()
})

it("supports namespace imports of hooks and custom helpers", () => {
  const tick = Signal(0)

  const App = () => {
    read(tick)

    const label = dom.useRef("count")
    const count = hooks.useCounter(1)
    // biome-ignore lint/complexity/useLiteralKeys: verifies computed string properties
    // biome-ignore lint/performance/noDynamicNamespaceImportAccess: verifies computed string properties
    const other = hooks["useCounter"](2)

    return (
      <div>
        {label}:{read(count.count)}:{read(other.count)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("count:1:2")

  act(root, () => {
    tick.write(1)
  })

  expect(text(root)).toBe("count:1:2")

  root.unmount()
})

it("scopes helper hooks without keying their returned nodes", async () => {
  const log: Array<number | string | undefined> = []

  const user = userEvent.setup()
  const Row = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{read(count)}
      </button>
    )
  }

  function useRow(label: string) {
    useRef(label)

    return <Row label={label} />
  }

  const App = () => {
    const rows = [useRow("a"), useRow("b")]

    log.push(...rows.map((row) => row.key))

    return <div>{rows}</div>
  }

  const { root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0b:0")
  expect(log).toStrictEqual([undefined, undefined])

  await user.click(screen.getByRole("button", { name: "b:0" }))

  expect(text(root)).toBe("a:0b:1")

  unmount()
})

it("keeps nested built-in and helper arguments independent", () => {
  const input = Signal(1)

  function useValue(value: number) {
    return useRef(value)
  }

  const App = () => {
    const first = useRef(useValue(read(input)))
    const second = useValue(useValue(read(input)))

    return (
      <div>
        {first}:{second}:{read(input)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1:1:1")

  act(root, () => {
    input.write(2)
  })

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

  const App = () => <div>{receiver().useValue(argument())}</div>

  const root = mount(<App />)

  expect(text(root)).toBe("4")
  expect(log).toStrictEqual(["receiver", "method", "argument", "hook"])

  act(root, () => {
    input.write(2)
  })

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

  const App = () => {
    useLog("a")

    if (read(active)) {
      useLog("b")
    }

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:a", "start:b"])

  act(root, () => {
    active.write(false)
  })

  expect(log).toStrictEqual(["start:a", "start:b", "stop:b"])

  act(root, () => {
    active.write(true)
  })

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

  const App = () => {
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

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["caught", "init"])

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["caught", "init"])

  root.unmount()
})
