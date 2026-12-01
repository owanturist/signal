// @vitest-environment node

import { parseSync } from "vite"

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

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
