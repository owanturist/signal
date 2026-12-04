import { transformHooks } from "../../compiler/transform"

const options = { filename: "/project/src/app.ts", root: "/project" }

describe("development", () => {
  it("prepends the binding name for named aliases and namespace imports", () => {
    const source = [
      'import { memo as wrap } from "@owanturist/signal-dom"',
      'import * as dom from "@owanturist/signal-dom"',
      'export const Settings = dom["lazy"](load, "default"), Panel = wrap(render, compare)',
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_lazy("Settings", load, "default")')
    expect(result?.code).toContain('_memo("Panel", render, compare)')
    expect(transformHooks(result?.code ?? "", options)).toBeNull()
  })
})

describe("production", () => {
  it("keeps the original binding name in production", () => {
    const source = [
      'import { lazy, memo } from "@owanturist/signal-dom"',
      "const Settings = lazy(load), Panel = memo(render)",
    ].join("\n")
    const result = transformHooks(source, { ...options, production: true })

    expect(result?.code).toContain('_lazy("Settings", load), Panel = _memo("Panel", render)')
  })
})

describe("source-preservation", () => {
  it("preserves wrapped initializers, comments, and type arguments", () => {
    const source = [
      'import * as dom from "@owanturist/signal-dom"',
      "const Panel = (dom./* wrapper */memo<Props>(render)!)",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('const Panel = (_memo/* wrapper */\n<Props>("Panel", render)!)')
  })

  it("leaves unassigned, shadowed, and foreign calls alone", () => {
    const source = [
      'import { lazy } from "@owanturist/signal-dom"',
      'import { memo } from "./other"',
      "lazy(load)",
      "const Foreign = memo(render)",
      "function local(lazy: typeof other) { const Local = lazy(load); return Local }",
    ].join("\n")

    expect(transformHooks(source, options)).toBeNull()
  })

  it("leaves a callee explicitly typed with the public signature alone", () => {
    const source = [
      'import { lazy } from "@owanturist/signal-dom"',
      "const Settings = (lazy as typeof lazy)<Props>(load)",
    ].join("\n")

    expect(transformHooks(source, options)).toBeNull()
  })

  it("does not mistake default or namespace imports for named factories", () => {
    const source = [
      'import lazy, * as memo from "@owanturist/signal-dom"',
      "const Settings = lazy(load), Panel = memo(render)",
    ].join("\n")

    expect(transformHooks(source, options)).toBeNull()
  })
})
