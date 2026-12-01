import { Signal } from "@owanturist/signal"
import { use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"
import { parseSync } from "vite"

import { transformHooks } from "../../compiler/transform"
import { render, text } from "../helpers"

const options = { filename: "/project/src/app.ts", root: "/project" }

const COMPACT_ID = /^[\w-]{12}:[\da-z]+$/u

const HOOK_IDS = /_(?:useRef|useEffect|scopeHook|scopeMethod)\("(?<id>[^"]+)"/gu

describe("development", () => {
  it("generates readable identities with project-relative source locations", () => {
    const source = [
      'import { useRef as ref, useEffect as effect } from "@owanturist/signal-dom"',
      "const value = ref(0)",
      "effect(() => {}, [])",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef("src/app.ts:2:15", 0)')
    expect(result?.code).toContain('_useEffect("src/app.ts:3:1", () => {}, [])')
    expect(transformHooks(source, options)?.code).toBe(result?.code)
  })
})

describe("production", () => {
  it("generates compact identities for built-in and custom hooks", () => {
    const source = [
      'import { useRef, useEffect } from "@owanturist/signal-dom"',
      "useRef(0)",
      "useEffect(() => {}, [])",
      "useValue()",
      "useHelpers().useValue()",
    ].join("\n")
    const production = { ...options, production: true }
    const result = transformHooks(source, production)
    const ids = Array.from(result?.code.matchAll(HOOK_IDS) ?? [], (match) => match.groups?.id)

    expect(ids).toHaveLength(5)
    expect(new Set(ids).size).toBe(5)
    expect(ids).toStrictEqual(ids.map(() => expect.stringMatching(COMPACT_ID)))
    expect(result?.code).not.toContain("src/app.ts")
    expect(transformHooks(source, production)?.code).toBe(result?.code)
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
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

    act(() => {
      tick.write(1)
    })

    expect(text(root)).toBe("2")
    expect(log).toStrictEqual([0, 1])

    unmount()
  })
})

describe("errors", () => {
  it.each([
    "const broken =",
    'import { useRef } from "@owanturist/signal-dom"; useRef()',
    'import { useRef } from "@owanturist/signal-dom"; useRef(0, "ref")',
  ])("retains source locations in production compiler errors: %s", (source) => {
    expect(() => transformHooks(source, { ...options, production: true })).toThrow("src/app.ts:1:")
  })

  it.each(['useRef(0, "ref")', 'useEffect(() => {}, [], "effect")'])(
    "rejects explicit identities: %s",
    (call) => {
      const source = `import { useRef, useEffect } from "@owanturist/signal-dom"; ${call}`

      expect(() => transformHooks(source, options)).toThrow("does not accept an explicit identity")
    },
  )

  it.each(["useRef()", "useEffect()"])("reports missing required hook arguments: %s", (call) => {
    const source = `import { useRef, useEffect } from "@owanturist/signal-dom"; ${call}`

    expect(() => transformHooks(source, options)).toThrow("requires")
    expect(() => transformHooks(source, options)).toThrow("src/app.ts:1:")
  })

  it("reports parser errors with the original filename", () => {
    expect(() => transformHooks("const broken =", options)).toThrow("src/app.ts:1:")
  })
})
