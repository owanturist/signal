// @vitest-environment node

import { parseSync } from "vite"

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

const COMPACT_ID = /^[\w-]{12}:[\da-z]+$/u

const HOOK_IDS = /_(?:useRef|useEffect|scopeHook|scopeMethod)\("(?<id>[^"]+)"/gu

it("generates compact identities for hooks and helpers", () => {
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
