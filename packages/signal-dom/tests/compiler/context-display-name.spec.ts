import { createContext } from "@owanturist/signal-dom"

import { transformHooks } from "../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

describe("development", () => {
  it("names contexts from named aliases and namespace imports", () => {
    const source = [
      'import { createContext as context } from "@owanturist/signal-dom"',
      'import * as dom from "@owanturist/signal-dom"',
      "export const Theme = context<string>(), Mode = dom.createContext('light')",
      'const Count = dom["createContext"](0)',
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_setContextDisplayName("Theme", context<string>())')
    expect(result?.code).toContain("_setContextDisplayName(\"Mode\", dom.createContext('light'))")
    expect(result?.code).toContain('_setContextDisplayName("Count", dom["createContext"](0))')
    expect(transformHooks(result?.code ?? "", options)).toBeNull()
  })
})

describe("production", () => {
  it("keeps the original variable name in production", () => {
    const source = [
      'import { createContext } from "@owanturist/signal-dom"',
      "const Theme = createContext<string>()",
    ].join("\n")
    const result = transformHooks(source, { ...options, production: true })

    expect(result?.code).toContain('_setContextDisplayName("Theme", createContext<string>())')
  })
})

describe("source-preservation", () => {
  it("preserves wrapped initializers without rewriting shadowed or foreign calls", () => {
    const source = [
      'import { createContext } from "@owanturist/signal-dom"',
      'import { createContext as foreignContext } from "./other"',
      "const Theme = (createContext<string>()!)",
      "const Foreign = foreignContext()",
      "function local(createContext: () => unknown) { const Local = createContext(); return Local }",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain(
      'const Theme = (_setContextDisplayName("Theme", createContext<string>())!)',
    )
    expect(result?.code).toContain("const Foreign = foreignContext()")
    expect(result?.code).toContain("const Local = createContext()")
  })
})

describe("runtime-integration", () => {
  it("makes the generated name available immediately and lets a later assignment override it", () => {
    const Theme = createContext<string>()

    expect(Theme.displayName).toBe("Theme")

    Theme.displayName = "Color scheme"

    expect(Theme.displayName).toBe("Color scheme")
  })
})
