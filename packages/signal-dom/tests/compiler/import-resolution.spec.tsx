import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: verifies compiled namespace imports
import * as dom from "@owanturist/signal-dom"
import { act, mount, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"
import { parseSync } from "vite"

import { transformHooks } from "../../compiler/transform"
// biome-ignore lint/performance/noNamespaceImport: verifies imported custom hook namespaces
import * as hooks from "../fixtures/hooks"
import { useCounter as counter, usePair } from "../fixtures/hooks"
import { render, text } from "../helpers"

const options = { filename: "/project/src/app.ts", root: "/project" }

describe("source-preservation", () => {
  it("compiles aliased and namespace useEvent imports from the package", () => {
    const source = [
      'import { useEvent as event } from "@owanturist/signal-dom"',
      'import * as dom from "@owanturist/signal-dom"',
      "event(callback)",
      'dom["useEvent"](callback)',
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useEvent("src/app.ts:3:1", callback)')
    expect(result?.code).toContain('_useEvent("src/app.ts:4:1", callback)')
  })

  it("recognizes namespace imports, including computed string properties", () => {
    const source = [
      'import * as dom from "@owanturist/signal-dom"',
      "dom.useRef(0)",
      'dom["useEffect"](() => {}, [])',
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef("src/app.ts:2:1", 0)')
    expect(result?.code).toContain('_useEffect("src/app.ts:3:1", () => {}, [])')
  })

  it("ignores other packages' built-ins and shadowed signal-dom imports", () => {
    const source = [
      'import { useRef as ref } from "@owanturist/signal-dom"',
      'import { useRef, useEffect } from "react"',
      "function render(ref: (value: number) => number) { return ref(0) }",
      "useRef(0)",
      "useEffect(() => {}, [])",
    ].join("\n")

    expect(transformHooks(source, options)).toBeNull()
  })

  it.each([
    "{ ref(0); const ref = (value: number) => value }",
    "function render() { ref(0); if (true) { var ref = () => 0 } }",
    "function render(ref: (value: number) => number) { ref(0) }",
    "function render({ nested: { ref = () => 0 } }) { ref(0) }",
    "try {} catch (ref) { ref(0) }",
    "for (const ref of values) { ref(0) }",
    "switch (value) { case 0: ref(0); break; case 1: const ref = () => 0 }",
    "const Render = class ref { static value = ref(0) }",
    "class Render { static { ref(0); var ref = () => 0 } }",
  ])("resolves shadowed aliases in lexical scopes: %s", (body) => {
    const source = ['import { useRef as ref } from "@owanturist/signal-dom"', body, "ref(1)"].join(
      "\n",
    )
    const result = transformHooks(source, options)

    expect(result?.code).toContain(body)
    expect(result?.code).toContain('_useRef("src/app.ts:3:1", 1)')
    expect(result?.code.match(/_useRef\(/gu)).toHaveLength(1)
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("keeps default parameter reads outside the function body's var scope", () => {
    const source = [
      'import { useRef as ref } from "@owanturist/signal-dom"',
      "function render(value = ref(0)) { var ref = () => 0; return value }",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef("src/app.ts:2:25", 0)')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })

  it("resolves a switch discriminant before entering its case scope", () => {
    const source = [
      'import { useRef as ref } from "@owanturist/signal-dom"',
      "switch (ref(0)) { case 0: const ref = () => 0; ref(1) }",
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef("src/app.ts:2:9", 0)')
    expect(result?.code).toContain("ref(1)")
    expect(result?.code.match(/_useRef\(/gu)).toHaveLength(1)
  })

  it("ignores type-only shadowing and resolves imports declared after calls", () => {
    const source = [
      "function render() { type ref = number; return ref(0) }",
      'import { useRef as ref } from "@owanturist/signal-dom"',
    ].join("\n")
    const result = transformHooks(source, options)

    expect(result?.code).toContain('_useRef("src/app.ts:1:47", 0)')
    expect(parseSync("app.ts", result?.code ?? "").errors).toStrictEqual([])
  })
})

describe("runtime-integration", () => {
  it("gives separate scopes to imported aliases and nested custom hooks", async () => {
    const user = userEvent.setup()
    const App = () => {
      const left = counter()
      const [middle, right] = usePair()

      return (
        <div>
          <button type="button" onClick={left.increment}>
            left:{use(left.count)}
          </button>
          <button type="button" onClick={middle.increment}>
            middle:{use(middle.count)}
          </button>
          <button type="button" onClick={right.increment}>
            right:{use(right.count)}
          </button>
        </div>
      )
    }

    const { root, unmount } = render(<App />)

    expect(text(root)).toBe("left:0middle:0right:0")

    await user.click(screen.getByRole("button", { name: "middle:0" }))
    await user.click(screen.getByRole("button", { name: "right:0" }))
    await user.click(screen.getByRole("button", { name: "right:1" }))

    expect(text(root)).toBe("left:0middle:1right:2")

    unmount()
  })

  it("preserves independent hook state through namespace imports", async () => {
    const tick = Signal(0)

    const App = () => {
      use(tick)

      const label = dom.useRef("count")
      const count = hooks.useCounter(1)
      // biome-ignore lint/complexity/useLiteralKeys: verifies computed string properties
      // biome-ignore lint/performance/noDynamicNamespaceImportAccess: verifies computed string properties
      const other = hooks["useCounter"](2)

      return (
        <div>
          {label}:{use(count.count)}:{use(other.count)}
        </div>
      )
    }

    const root = mount(<App />)

    expect(text(root)).toBe("count:1:2")

    await act(root, () => {
      tick.write(1)
    })

    expect(text(root)).toBe("count:1:2")

    root.unmount()
  })
})
