import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, act, keyed, mount, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import { parseSync } from "vite"

import { transformHooks } from "../../compiler/transform"
import { deferred, render, text } from "../helpers"

const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["tests/compiler/custom-hooks.spec.tsx:81:9","tests/compiler/custom-hooks.spec.tsx:20:17","ref"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)
const OPTIONAL_CUSTOM_HOOK_CALL_ERROR = new Error(
  "src/app.ts:1:1: Optional calls to custom hooks are not supported.",
)
const SUPER_CUSTOM_HOOK_CALL_ERROR = new Error(
  'src/app.ts:1:45: Calls to custom hooks through "super" are not supported.',
)

function useCounter() {
  const count = useRef(() => Signal(0))

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

const options = { filename: "/project/src/app.ts", root: "/project" }

describe("if-else", () => {
  it("starts and cleans up each active branch independently", async () => {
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

      if (use(active)) {
        useLog("b")
      }

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:a", "start:b"])

    await act(root, () => {
      active.write(false)
    })

    expect(log).toStrictEqual(["start:a", "start:b", "stop:b"])

    await act(root, () => {
      active.write(true)
    })

    expect(log).toStrictEqual(["start:a", "start:b", "stop:b", "start:b"])

    root.unmount()
  })
})

describe("unkeyed-loop", () => {
  it("rejects repeated call identities without item keys", () => {
    const App = () => {
      for (const _value of [1, 2]) {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Trigger a duplicate hook registration in an unkeyed loop.
        useCounter()
      }

      return <div />
    }

    expect(() => mount(<App />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
  })
})

describe("development", () => {
  it("scopes local custom hooks, imported aliases, and namespace hooks", () => {
    const source = [
      'import { useCounter as counter } from "./hooks"',
      'import * as hooks from "./hooks"',
      "function usePair() { return [counter(), counter()] }",
      'usePair(); hooks["useCounter"]()',
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('from "@owanturist/signal-dom/compiler-runtime"')
    expect(result?.code).toContain('_scopeHook("src/app.ts:3:30", counter)()')
    expect(result?.code).toContain('_scopeHook("src/app.ts:3:41", counter)()')
    expect(result?.code).toContain('_scopeHook("src/app.ts:4:1", usePair)()')
    expect(result?.code).toContain('_scopeMethod("src/app.ts:4:12", hooks, "useCounter")()')
  })

  it.each([
    { name: "useMemo", args: "() => 2, []", sites: [12, 22, 39] },
    { name: "useEvent", args: "() => 2", sites: [13, 23, 41] },
  ])(
    "scopes custom hooks named $name independently of the built-in",
    ({ name, args, sites: [alias, method, builtin] }) => {
      const source = [
        `import { ${name} as builtin } from "@owanturist/signal-dom"`,
        `import { ${name} as custom } from "./hooks"`,
        'import * as hooks from "./hooks"',
        `const ${name} = () => 1`,
        `${name}(); custom(); hooks.${name}(); builtin(${args})`,
      ].join("\n")
      const result = transformHooks(source, options)

      expect(result?.code).toContain(`_scopeHook("src/app.ts:5:1", ${name})()`)
      expect(result?.code).toContain(`_scopeHook("src/app.ts:5:${alias}", custom)()`)
      expect(result?.code).toContain(`_scopeMethod("src/app.ts:5:${method}", hooks, "${name}")()`)
      expect(result?.code).toContain(`_${name}("src/app.ts:5:${builtin}", ${args})`)
    },
  )
})

describe("source-preservation", () => {
  it("preserves nested hooks, type arguments, comments, and trailing commas", () => {
    const source = [
      'import { useRef, useEffect } from "@owanturist/signal-dom"',
      "function useNumber() { return useRef<number>(0) }",
      "useRef(useNumber(), /* keep */)",
      "useEffect(() => {}, /* every render */)",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef<number>("src/app.ts:2:31", 0)')
    expect(result?.code).toContain("/* keep */")
    expect(result?.code).toContain('_useEffect("src/app.ts:4:1", () => {}')
    expect(result?.code).toContain("/* every render */")
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("preserves await and yield in custom hook arguments", () => {
    const source = [
      "async function run() { return useValue(await load()) }",
      "function* walk() { return useValue(yield 1) }",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_scopeHook("src/app.ts:1:31", useValue)(await load())')
    expect(result?.code).toContain('_scopeHook("src/app.ts:2:27", useValue)(yield 1)')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("keeps custom hook calls in receiver expressions when transforming methods", () => {
    const source = "useHelpers().useValue(1)"
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_scopeHook("src/app.ts:1:1", useHelpers)()')
    expect(result?.code).toContain('"useValue")(1)')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("preserves comments in transformed method properties and nested receiver calls", () => {
    const source = 'useHelpers() /* receiver */ ["useValue"](useValue())'
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_scopeHook("src/app.ts:1:1", useHelpers)()')
    expect(result?.code).toContain("/* receiver */")
    expect(result?.code).toContain('_scopeHook("src/app.ts:1:42", useValue)()')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("preserves callee comments without inserting a newline after return", () => {
    const source = [
      'import * as dom from "@owanturist/signal-dom"',
      "function render() { return dom // keep",
      "  .useRef(0) }",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain("return _useRef// keep\n")
    expect(result?.code).toContain('("src/app.ts:2:28", 0)')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("supports TSX without lowering JSX and skips modules without hooks", () => {
    const source =
      'import { useRef } from "@owanturist/signal-dom"; const App = () => <div>{useRef(0)}</div>'
    const result = transformHooks(source, { ...options, filename: "/project/src/app.tsx" })

    expect(result?.code).toContain("<div>")
    expect(result?.code).toContain("</div>")
    expect(parseSync("app.tsx", result?.code ?? "").errors).toStrictEqual([])
    expect(transformHooks("export const value = 1", options)).toBeNull()
  })
})

describe("runtime-integration", () => {
  it("scopes custom hooks without keying their returned nodes", () => {
    const log: Array<number | string | undefined> = []

    const Row = ({ label }: { label: string }) => <button type="button">{label}</button>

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

    expect(text(root)).toBe("ab")
    expect(log).toStrictEqual([undefined, undefined])

    unmount()
  })

  it("keeps nested built-in and custom hook arguments independent", async () => {
    const input = Signal(1)

    function useValue(value: number) {
      return useRef(value)
    }

    const App = () => {
      const first = useRef(useValue(use(input)))
      const second = useValue(useValue(use(input)))

      return (
        <div>
          {first}:{second}:{use(input)}
        </div>
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("1:1:1")

    await act(root, () => {
      input.write(2)
    })

    expect(text(root)).toBe("1:1:2")

    root.unmount()
  })

  it("preserves method receivers and evaluates the callee before arguments exactly once", async () => {
    const log: Array<string> = []

    const input = Signal(1)
    const hooks = {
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

      return hooks
    }

    function argument() {
      log.push("argument")

      return use(input)
    }

    const App = () => <div>{receiver().useValue(argument())}</div>

    const root = mount(<App />)

    expect(text(root)).toBe("4")
    expect(log).toStrictEqual(["receiver", "method", "argument", "hook"])

    await act(root, () => {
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
})

describe("errors", () => {
  it("restores nested method scopes after suspension and a caught rejection", async () => {
    const log: Array<string> = []

    const failure = new Error("request failed")
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const pending = deferred<string>()
    const promise = Signal(ready)
    const tick = Signal(0)
    const hooks = {
      useValue() {
        return useRef("value")
      },
      useResult(promise: Promise<string>) {
        this.useValue()
        return use(promise)
      },
    }

    const Content = () => {
      const current = use(tick)
      try {
        hooks.useResult(use(promise))
      } catch (error) {
        if (error !== failure) {
          throw error
        }
        log.push("caught")
      }
      return <p>{useRef(current)}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      pending.reject(failure)
      await pending.promise.catch(() => undefined)
    })

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual(["caught"])

    await act(() => tick.write(1))

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual(["caught", "caught"])
  })

  it.each([
    ["useValue?.()", OPTIONAL_CUSTOM_HOOK_CALL_ERROR],
    [
      "class Child extends Parent { run() { return super.useValue() } }",
      SUPER_CUSTOM_HOOK_CALL_ERROR,
    ],
  ])("retains source locations in production compiler errors: %s", (source, error) => {
    expect(() => transformHooks(source, { ...options, production: true })).toThrow(error)
  })

  it("restores custom hook scopes after a caught error", async () => {
    const log: Array<string> = []

    const active = Signal(true)

    function useBroken() {
      throw new Error("custom hook failed")
    }

    const App = () => {
      if (use(active)) {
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

    await act(root, () => {
      active.write(false)
    })

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["caught", "init"])

    root.unmount()
  })

  it.each(["useValue?.()", "hooks?.useValue()", "hooks?.get().useValue()"])(
    "rejects unsupported optional calls: %s",
    (source) => {
      expect(() => transformHooks(source, options)).toThrow(OPTIONAL_CUSTOM_HOOK_CALL_ERROR)
    },
  )

  it("rejects calls through super", () => {
    const source = "class Child extends Parent { run() { return super.useValue() } }"

    expect(() => transformHooks(source, options)).toThrow(SUPER_CUSTOM_HOOK_CALL_ERROR)
  })
})

describe("early-return", () => {
  it("disposes skipped custom hook scopes while retaining preceding custom hook values", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const input = Signal(1)

    function useValue(label: string, value: number) {
      const retained = useRef(() => {
        log.push(`init:${label}:${value}`)

        return value
      })

      useEffect(
        () => () => {
          log.push(`stop:${label}`)
        },
        [label],
      )

      return retained
    }

    const Content = () => {
      const current = use(input)
      const retained = useValue("before", current)

      if (!use(active)) {
        return <p>{retained}:inactive</p>
      }

      return (
        <p>
          {retained}:{useValue("after", current)}
        </p>
      )
    }

    const { act } = render(<Content />)

    expect(screen.getByText("1:1")).toBeInTheDocument()
    expect(log).toStrictEqual(["init:before:1", "init:after:1"])

    await act(() => active.write(false))

    expect(screen.getByText("1:inactive")).toBeInTheDocument()
    expect(log).toStrictEqual(["init:before:1", "init:after:1", "stop:after"])

    await act(() => input.write(2))

    expect(screen.getByText("1:inactive")).toBeInTheDocument()
    expect(log).toStrictEqual(["init:before:1", "init:after:1", "stop:after"])

    await act(() => active.write(true))

    expect(screen.getByText("1:2")).toBeInTheDocument()
    expect(log).toStrictEqual(["init:before:1", "init:after:1", "stop:after", "init:after:2"])
  })
})

describe("keyed-loop", () => {
  it("ends only the conditional custom hook scope inside a retained item", async () => {
    const log: Array<string> = []

    const first = { id: "first", active: Signal(true), value: Signal(1) }
    const second = { id: "second", active: Signal(true), value: Signal(2) }
    const items = [first, second]

    function useValue(label: string) {
      return useRef(() => {
        log.push(label)

        return label
      })
    }

    const Content = () => (
      <p role="status">
        {items.map(({ id, active, value }) =>
          keyed(id, () => {
            if (use(active)) {
              return <span>{useValue(`${id}:${use(value)}`)}|</span>
            }

            return <span>{id}:inactive|</span>
          }),
        )}
      </p>
    )

    const { act } = render(<Content />)

    expect(screen.getByRole("status")).toHaveTextContent("first:1|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2"])

    await act(() => first.active.write(false))

    expect(screen.getByRole("status")).toHaveTextContent("first:inactive|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2"])

    await act(() => {
      first.value.write(10)
      second.value.write(20)
    })

    expect(screen.getByRole("status")).toHaveTextContent("first:inactive|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2"])

    await act(() => first.active.write(true))

    expect(screen.getByRole("status")).toHaveTextContent("first:10|second:2|")
    expect(log).toStrictEqual(["first:1", "second:2", "first:10"])
  })
})
