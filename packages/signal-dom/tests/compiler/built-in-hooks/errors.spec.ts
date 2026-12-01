// @vitest-environment node

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

it.each([
  "const broken =",
  'import { useRef } from "@owanturist/signal-dom"; useRef()',
  'import { useRef } from "@owanturist/signal-dom"; useRef(0, "ref")',
  "useValue?.()",
  "class Child extends Parent { run() { return super.useValue() } }",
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
