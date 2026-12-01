// @vitest-environment node

import { parseSync } from "vite"

import { transformHooks } from "../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

describe("development", () => {
  it.each([
    { mode: "development", production: false },
    { mode: "production", production: true },
  ])("leaves compiled built-in and custom hooks unchanged in $mode", ({ production }) => {
    const source = [
      'import { useRef, useEffect } from "@owanturist/signal-dom"',
      "useRef(0)",
      "useEffect(() => {}, [])",
      "useValue()",
      "useHelpers().useValue()",
    ].join("\n")
    const result = transformHooks(source, { ...options, production })

    expect(result?.code).toContain("useRef as _useRef")
    expect(result?.code).toContain("useEffect as _useEffect")
    expect(transformHooks(result?.code ?? "", { ...options, production })).toBeNull()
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
})

describe("source-preservation", () => {
  it("inserts runtime imports after directives and shebangs", () => {
    const source = '#!/usr/bin/env node\n"use client";\nuseValue()'
    const result = transformHooks(source, options)

    expect(result?.code.startsWith('#!/usr/bin/env node\n"use client";')).toBe(true)
    expect(result?.code.indexOf('"use client"')).toBeLessThan(result?.code.indexOf("import") ?? 0)
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })
})
