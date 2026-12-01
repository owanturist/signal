// @vitest-environment node

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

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
