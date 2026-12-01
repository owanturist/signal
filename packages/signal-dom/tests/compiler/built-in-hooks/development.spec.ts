// @vitest-environment node

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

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
