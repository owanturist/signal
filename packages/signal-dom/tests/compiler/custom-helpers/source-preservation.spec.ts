// @vitest-environment node

import { parseSync } from "vite"

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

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
