import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"
import { parseSync } from "vite"

import { transformHooks } from "../../compiler/transform"
import { render, text } from "../helpers"

function useCounter() {
  const count = useRef(() => Signal(0))

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

const options = { filename: "/project/src/app.ts", root: "/project" }

describe("if-else", () => {
  it("starts and cleans up each active branch independently", () => {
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

    act(root, () => {
      active.write(false)
    })

    expect(log).toStrictEqual(["start:a", "start:b", "stop:b"])

    act(root, () => {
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
        useCounter()
      }

      return <div />
    }

    expect(() => mount(<App />)).toThrow('","ref"] is used twice in one render.')
  })
})

describe("development", () => {
  it("scopes local helpers, imported aliases, and namespace helpers", () => {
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

  it("preserves await and yield in custom helper arguments", () => {
    const source = [
      "async function run() { return useValue(await load()) }",
      "function* walk() { return useValue(yield 1) }",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_scopeHook("src/app.ts:1:31", useValue)(await load())')
    expect(result?.code).toContain('_scopeHook("src/app.ts:2:27", useValue)(yield 1)')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("keeps helper calls in receiver expressions when transforming methods", () => {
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
  it("scopes helper hooks without keying their returned nodes", () => {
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

  it("keeps nested built-in and helper arguments independent", () => {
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

      return use(input)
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
})

describe("errors", () => {
  it.each(["useValue?.()", "class Child extends Parent { run() { return super.useValue() } }"])(
    "retains source locations in production compiler errors: %s",
    (source) => {
      expect(() => transformHooks(source, { ...options, production: true })).toThrow(
        "src/app.ts:1:",
      )
    },
  )

  it("restores helper scopes after a caught error", () => {
    const log: Array<string> = []

    const active = Signal(true)

    function useBroken() {
      throw new Error("helper failed")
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

    act(root, () => {
      active.write(false)
    })

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual(["caught", "init"])

    root.unmount()
  })

  it.each(["useValue?.()", "helpers?.useValue()", "helpers?.get().useValue()"])(
    "rejects unsupported optional calls: %s",
    (source) => {
      expect(() => transformHooks(source, options)).toThrow(
        "Optional calls to hook helpers are not supported",
      )
    },
  )

  it("rejects calls through super", () => {
    const source = "class Child extends Parent { run() { return super.useValue() } }"

    expect(() => transformHooks(source, options)).toThrow(
      "Calls to hook helpers through super are not supported",
    )
  })
})
