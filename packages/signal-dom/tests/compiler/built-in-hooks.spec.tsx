import { Signal } from "@owanturist/signal"
import { use, useEffect, useEvent, useMemo, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"
import { parseSync } from "vite"

import { transformHooks } from "../../compiler/transform"
import { render, text } from "../helpers"

const MISSING_USE_MEMO_DEPENDENCIES_ERROR = new Error(
  'src/app.ts:1:51: The "useMemo" hook requires a dependency array.',
)
const UNEXPECTED_TOKEN_ERROR = new SyntaxError("src/app.ts:1:15: Unexpected token")
const MISSING_USE_EVENT_CALLBACK_ERROR = new Error(
  'src/app.ts:2:1: The "useEvent" hook requires a callback.',
)
const USE_EVENT_CALLBACK_COUNT_ERROR = new Error(
  'src/app.ts:2:1: The "useEvent" hook requires exactly one callback.',
)
const PRODUCTION_USE_REF_MISSING_INITIAL_VALUE_ERROR = new Error(
  'src/app.ts:1:50: The "useRef" hook requires an initial value.',
)
const PRODUCTION_USE_REF_EXPLICIT_IDENTITY_ERROR = new Error(
  'src/app.ts:1:50: The "useRef" hook does not accept an explicit identity.',
)
const USE_REF_EXPLICIT_IDENTITY_ERROR = new Error(
  'src/app.ts:1:61: The "useRef" hook does not accept an explicit identity.',
)
const USE_EFFECT_EXPLICIT_IDENTITY_ERROR = new Error(
  'src/app.ts:1:61: The "useEffect" hook does not accept an explicit identity.',
)
const USE_REF_MISSING_INITIAL_VALUE_ERROR = new Error(
  'src/app.ts:1:61: The "useRef" hook requires an initial value.',
)
const MISSING_USE_EFFECT_LISTENER_ERROR = new Error(
  'src/app.ts:1:61: The "useEffect" hook requires a listener.',
)

const options = { filename: "/project/src/app.ts", root: "/project" }

const COMPACT_ID = /^[\w-]{12}:[\da-z]+$/u

const HOOK_IDS = /_(?:useRef|useEffect|useEvent|useMemo|scopeHook|scopeMethod)\("(?<id>[^"]+)"/gu

describe("development", () => {
  it("generates readable identities with project-relative source locations", () => {
    const source = [
      'import { useRef as ref, useEffect as effect, useMemo as memo, useEvent as event } from "@owanturist/signal-dom"',
      "const value = ref(0)",
      "effect(() => {}, [])",
      "memo(() => value, [value])",
      "event(() => value)",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef("src/app.ts:2:15", 0)')
    expect(result?.code).toContain('_useEffect("src/app.ts:3:1", () => {}, [])')
    expect(result?.code).toContain('_useMemo("src/app.ts:4:1", () => value, [value])')
    expect(result?.code).toContain('_useEvent("src/app.ts:5:1", () => value)')
    expect(transformHooks(source, options)?.code).toBe(result?.code)
  })
})

describe("production", () => {
  it("generates compact identities for built-in and custom hooks", () => {
    const source = [
      'import { useRef, useEffect, useEvent, useMemo } from "@owanturist/signal-dom"',
      "useRef(0)",
      "useEffect(() => {}, [])",
      "useMemo(() => 1, [])",
      "useEvent(() => 2)",
      "useValue()",
      "useHelpers().useValue()",
    ].join("\n")
    const production = { ...options, production: true }
    const result = transformHooks(source, production)
    const ids = Array.from(result?.code.matchAll(HOOK_IDS) ?? [], (match) => match.groups?.id)

    expect(ids).toHaveLength(7)
    expect(new Set(ids).size).toBe(7)
    expect(ids).toStrictEqual(ids.map(() => expect.stringMatching(COMPACT_ID)))
    expect(result?.code).not.toContain("src/app.ts")
    expect(transformHooks(source, production)?.code).toBe(result?.code)
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
    expect(
      transformHooks(source, {
        filename: "/another-project/src/app.ts",
        root: "/another-project",
        production: true,
      })?.code,
    ).toBe(result?.code)
  })

  it("distinguishes identical call sites in different files", () => {
    const source = 'import { useRef } from "@owanturist/signal-dom"; useRef(0)'
    const first = transformHooks(source, { ...options, production: true })
    const second = transformHooks(source, {
      ...options,
      filename: "/project/src/other.ts",
      production: true,
    })
    const relocated = transformHooks(source, {
      filename: "/another-project/src/app.ts",
      root: "/another-project",
      production: true,
    })

    expect(first?.code).not.toBe(second?.code)
    expect(relocated?.code).toBe(first?.code)
  })
})

describe("source-preservation", () => {
  it.each([
    { mode: "development", production: false },
    { mode: "production", production: true },
  ])("maps transformed code to the original source in $mode", ({ production }) => {
    const source = [
      'import { useRef, useEffect } from "@owanturist/signal-dom"',
      "useRef(0)",
      "useEffect(() => {}, [])",
      "useValue()",
      "useHelpers().useValue()",
    ].join("\n")
    const result = transformHooks(source, { ...options, production })

    expect(result?.map.sources).toStrictEqual(["src/app.ts"])
    expect(result?.map.sourcesContent).toStrictEqual([source])
    expect(result?.map.mappings).not.toBe("")
  })

  it("places generated identities before spread arguments", () => {
    const source = [
      'import { useRef, useEffect } from "@owanturist/signal-dom"',
      "useRef(...initial)",
      "useEffect(...effect)",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef("src/app.ts:2:1", ...initial)')
    expect(result?.code).toContain('_useEffect("src/app.ts:3:1", ...effect)')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("keeps Unicode columns, CRLF line endings, and untouched source formatting", () => {
    const body = 'const emoji = "😀";  ref( 0 ) // keep'
    const source = ['import { useRef as ref } from "@owanturist/signal-dom"', body].join("\r\n")
    const result = transformHooks(source, { ...options, filename: "src/app.ts?direct" })
    const column = body.indexOf("ref(") + 1

    expect(result?.code).toContain(body.replace("ref( 0", `_useRef( "src/app.ts:2:${column}", 0`))
    expect(result?.code).toContain("\r\n")
    expect(result?.map.sourcesContent).toStrictEqual([source])
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })
})

describe("runtime-integration", () => {
  it("passes the spread callback tuple to the generated runtime call", async () => {
    const saved = vi.fn()
    const user = userEvent.setup()

    const App = () => {
      const args = [() => saved("ready")] as const
      const save = useEvent(...args)
      return (
        <button type="button" onClick={save}>
          Save
        </button>
      )
    }

    render(<App />)
    await user.click(screen.getByRole("button", { name: "Save" }))

    expect(saved).toHaveBeenCalledExactlyOnceWith("ready")
  })

  it("preserves refs and effect dependencies supplied through spread arguments", async () => {
    const log: Array<number> = []

    const user = userEvent.setup()
    const tick = Signal(0)
    const initial = [() => Signal(1)] as const

    const App = () => {
      const value = use(tick)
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
          {use(count)}
        </button>
      )
    }

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("1")
    expect(log).toStrictEqual([0])

    await user.click(screen.getByRole("button", { name: "1" }))

    expect(text(root)).toBe("2")
    expect(log).toStrictEqual([0])

    await act(() => {
      tick.write(1)
    })

    expect(text(root)).toBe("2")
    expect(log).toStrictEqual([0, 1])

    unmount()
  })

  it("preserves memo dependencies supplied through spread arguments", async () => {
    const source = Signal(1)

    const App = () => {
      const value = use(source)
      const args = [() => value * 2, [value]] as const
      return <p>{useMemo(...args)}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("2")).toBeInTheDocument()

    await act(() => source.write(2))
    expect(screen.getByText("4")).toBeInTheDocument()
  })
})

describe("errors", () => {
  it.each([
    { production: false, call: "useEvent()", error: MISSING_USE_EVENT_CALLBACK_ERROR },
    { production: true, call: "useEvent()", error: MISSING_USE_EVENT_CALLBACK_ERROR },
    {
      production: false,
      call: "useEvent(() => {}, [])",
      error: USE_EVENT_CALLBACK_COUNT_ERROR,
    },
    {
      production: true,
      call: "useEvent(() => {}, [])",
      error: USE_EVENT_CALLBACK_COUNT_ERROR,
    },
  ])("rejects $call with production mode $production", ({ production, call, error }) => {
    const source = `import { useEvent } from "@owanturist/signal-dom"\n${call}`

    expect(() => transformHooks(source, { ...options, production })).toThrow(error)
  })

  it("requires an explicit dependency array for a memo factory", () => {
    const source = 'import { useMemo } from "@owanturist/signal-dom"; useMemo(() => 1)'

    expect(() => transformHooks(source, options)).toThrow(MISSING_USE_MEMO_DEPENDENCIES_ERROR)
  })

  it.each([
    ["const broken =", UNEXPECTED_TOKEN_ERROR],
    [
      'import { useRef } from "@owanturist/signal-dom"; useRef()',
      PRODUCTION_USE_REF_MISSING_INITIAL_VALUE_ERROR,
    ],
    [
      'import { useRef } from "@owanturist/signal-dom"; useRef(0, "ref")',
      PRODUCTION_USE_REF_EXPLICIT_IDENTITY_ERROR,
    ],
  ])("retains source locations in production compiler errors: %s", (source, error) => {
    expect(() => transformHooks(source, { ...options, production: true })).toThrow(error)
  })

  it.each([
    ['useRef(0, "ref")', USE_REF_EXPLICIT_IDENTITY_ERROR],
    ['useEffect(() => {}, [], "effect")', USE_EFFECT_EXPLICIT_IDENTITY_ERROR],
  ])("rejects explicit identities: %s", (call, error) => {
    const source = `import { useRef, useEffect } from "@owanturist/signal-dom"; ${call}`

    expect(() => transformHooks(source, options)).toThrow(error)
  })

  it.each([
    ["useRef()", USE_REF_MISSING_INITIAL_VALUE_ERROR],
    ["useEffect()", MISSING_USE_EFFECT_LISTENER_ERROR],
  ])("reports missing required hook arguments: %s", (call, error) => {
    const source = `import { useRef, useEffect } from "@owanturist/signal-dom"; ${call}`

    expect(() => transformHooks(source, options)).toThrow(error)
  })

  it("reports parser errors with the original filename", () => {
    expect(() => transformHooks("const broken =", options)).toThrow(UNEXPECTED_TOKEN_ERROR)
  })
})
