import { parseSync } from "vite"

import { transformHooks } from "../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }
const COMPACT_ID = /^[\w-]{12}:[\da-z]+$/u
const HOOK_IDS = /_(?:useRef|useEffect|scopeHook|scopeMethod)\("(?<id>[^"]+)"/gu

it("generates readable ids for aliased signal-dom imports with project-relative paths", () => {
  const source = [
    'import { useRef as ref, useEffect as effect } from "@owanturist/signal-dom"',
    "const value = ref(0)",
    "effect(() => {}, [])",
  ].join("\n")
  const result = transformHooks(source, options)

  expect(result?.code).toContain("useRef as _useRef")
  expect(result?.code).toContain("useEffect as _useEffect")
  expect(result?.code).toContain('_useRef("src/app.ts:2:15", 0)')
  expect(result?.code).toContain('_useEffect("src/app.ts:3:1", () => {}, [])')
  expect(result?.map?.sources).toStrictEqual(["src/app.ts"])
  expect(result?.map?.sourcesContent).toStrictEqual([source])
  expect(result?.map?.mappings).not.toBe("")
  expect(transformHooks(source, options)?.code).toBe(result?.code)
  expect(transformHooks(result?.code ?? "", options)).toBeNull()
})

it("generates compact production ids for built-ins and custom helpers", () => {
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
  expect(result?.map.sources).toStrictEqual(["src/app.ts"])
  expect(result?.map.sourcesContent).toStrictEqual([source])
  expect(result?.map.mappings).not.toBe("")
  expect(transformHooks(source, production)?.code).toBe(result?.code)
  expect(transformHooks(result?.code ?? "", production)).toBeNull()
  expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
})

it("distinguishes production ids across files with identical hook calls", () => {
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

it.each([
  "const broken =",
  'import { useRef } from "@owanturist/signal-dom"; useRef()',
  'import { useRef } from "@owanturist/signal-dom"; useRef(0, "ref")',
  "useValue?.()",
  "class Child extends Parent { run() { return super.useValue() } }",
])("retains source locations in production compiler errors: %s", (source) => {
  expect(() => transformHooks(source, { ...options, production: true })).toThrow("src/app.ts:1:")
})

it("recognizes namespace imports, including computed string properties", () => {
  const source = [
    'import * as dom from "@owanturist/signal-dom"',
    "dom.useRef(0)",
    'dom["useEffect"](() => {}, [])',
  ].join("\n")
  const result = transformHooks(source, options)

  expect(result?.code).toContain('_useRef("src/app.ts:2:1", 0)')
  expect(result?.code).toContain('_useEffect("src/app.ts:3:1", () => {}, [])')
})

it.each(['useRef(0, "ref")', 'useEffect(() => {}, [], "effect")'])(
  "rejects explicit identities: %s",
  (call) => {
    const source = `import { useRef, useEffect } from "@owanturist/signal-dom"; ${call}`

    expect(() => transformHooks(source, options)).toThrow("does not accept an explicit identity")
  },
)

it("ignores other packages' built-ins and shadowed signal-dom imports", () => {
  const source = [
    'import { useRef as ref } from "@owanturist/signal-dom"',
    'import { useRef, useEffect } from "react"',
    "function render(ref: (value: number) => number) { return ref(0) }",
    "useRef(0)",
    "useEffect(() => {}, [])",
  ].join("\n")

  expect(transformHooks(source, options)).toBeNull()
})

it.each([
  "{ ref(0); const ref = (value: number) => value }",
  "function render() { ref(0); if (true) { var ref = () => 0 } }",
  "function render(ref: (value: number) => number) { ref(0) }",
  "function render({ nested: { ref = () => 0 } }) { ref(0) }",
  "try {} catch (ref) { ref(0) }",
  "for (const ref of values) { ref(0) }",
  "switch (value) { case 0: ref(0); break; case 1: const ref = () => 0 }",
  "const Render = class ref { static value = ref(0) }",
  "class Render { static { ref(0); var ref = () => 0 } }",
])("resolves shadowed aliases in lexical scopes: %s", (body) => {
  const source = ['import { useRef as ref } from "@owanturist/signal-dom"', body, "ref(1)"].join(
    "\n",
  )
  const result = transformHooks(source, options)

  expect(result?.code).toContain(body)
  expect(result?.code).toContain('_useRef("src/app.ts:3:1", 1)')
  expect(result?.code.match(/_useRef\(/gu)).toHaveLength(1)
  expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
})

it("keeps default parameter reads outside the function body's var scope", () => {
  const source = [
    'import { useRef as ref } from "@owanturist/signal-dom"',
    "function render(value = ref(0)) { var ref = () => 0; return value }",
  ].join("\n")
  const result = transformHooks(source, options)

  expect(result?.code).toContain('_useRef("src/app.ts:2:25", 0)')
  expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
})

it("resolves a switch discriminant before entering its case scope", () => {
  const source = [
    'import { useRef as ref } from "@owanturist/signal-dom"',
    "switch (ref(0)) { case 0: const ref = () => 0; ref(1) }",
  ].join("\n")
  const result = transformHooks(source, options)

  expect(result?.code).toContain('_useRef("src/app.ts:2:9", 0)')
  expect(result?.code).toContain("ref(1)")
  expect(result?.code.match(/_useRef\(/gu)).toHaveLength(1)
})

it("ignores type-only shadowing and resolves imports declared after calls", () => {
  const source = [
    "function render() { type ref = number; return ref(0) }",
    'import { useRef as ref } from "@owanturist/signal-dom"',
  ].join("\n")
  const result = transformHooks(source, options)

  expect(result?.code).toContain('_useRef("src/app.ts:1:47", 0)')
  expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
})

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

it("avoids generated import name collisions and is idempotent", () => {
  const source = "const _scopeHook = 1; function useValue() {} useValue()"
  const result = transformHooks(source, options)

  expect(result?.code).toContain("scopeHook as _scopeHook2")
  expect(transformHooks(result?.code ?? "", options)).toBeNull()
})

it("avoids generated imports shadowed by nested parameters and unresolved names", () => {
  const source = [
    'import { useRef } from "@owanturist/signal-dom"',
    "_useRef2",
    "function render(_useRef: number) { return useRef(0) }",
  ].join("\n")
  const result = transformHooks(source, options)

  expect(result?.code).toContain("useRef as _useRef3")
  expect(result?.code).toContain('_useRef3("src/app.ts:3:43", 0)')
})

it("inserts runtime imports after directives and shebangs", () => {
  const source = '#!/usr/bin/env node\n"use client";\nuseValue()'
  const result = transformHooks(source, options)

  expect(result?.code.startsWith('#!/usr/bin/env node\n"use client";')).toBe(true)
  expect(result?.code.indexOf('"use client"')).toBeLessThan(result?.code.indexOf("import") ?? 0)
  expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
})

it.each(["useRef()", "useEffect()"])("reports missing required hook arguments: %s", (call) => {
  const source = `import { useRef, useEffect } from "@owanturist/signal-dom"; ${call}`

  expect(() => transformHooks(source, options)).toThrow("requires")
  expect(() => transformHooks(source, options)).toThrow("src/app.ts:1:")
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

it.each(["useValue?.()", "helpers?.useValue()", "helpers?.get().useValue()"])(
  "reports optional helper calls instead of changing their short-circuit behavior: %s",
  (source) => {
    expect(() => transformHooks(source, options)).toThrow(
      "Optional calls to hook helpers are not supported",
    )
  },
)

it("reports helper calls through super", () => {
  const source = "class Child extends Parent { run() { return super.useValue() } }"

  expect(() => transformHooks(source, options)).toThrow(
    "Calls to hook helpers through super are not supported",
  )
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

it("reports parser errors with the original filename", () => {
  expect(() => transformHooks("const broken =", options)).toThrow("src/app.ts:1:")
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
