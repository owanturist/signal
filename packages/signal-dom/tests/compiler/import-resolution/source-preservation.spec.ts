// @vitest-environment node

import { parseSync } from "vite"

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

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
