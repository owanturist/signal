// @vitest-environment node

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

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
