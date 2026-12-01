// @vitest-environment node

import { parseSync } from "vite"

import { transformHooks } from "../../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

it("inserts runtime imports after directives and shebangs", () => {
  const source = '#!/usr/bin/env node\n"use client";\nuseValue()'
  const result = transformHooks(source, options)

  expect(result?.code.startsWith('#!/usr/bin/env node\n"use client";')).toBe(true)
  expect(result?.code.indexOf('"use client"')).toBeLessThan(result?.code.indexOf("import") ?? 0)
  expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
})
