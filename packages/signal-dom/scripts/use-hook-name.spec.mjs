// @vitest-environment node

import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempDisposableSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

const BIOME = fileURLToPath(import.meta.resolve("@biomejs/biome/bin/biome"))
const PACKAGE = fileURLToPath(new URL("../", import.meta.url))
const REGISTER_HOOK_NAME_ERROR =
  "Rename this helper to useRegister because it calls a Signal DOM hook."

function lint(source, filename = "src/example.tsx") {
  using project = mkdtempDisposableSync(join(tmpdir(), "signal-dom-biome-"))
  const scope = join(project.path, "node_modules", "@owanturist")

  mkdirSync(scope, { recursive: true })
  symlinkSync(PACKAGE, join(scope, "signal-dom"), "junction")
  mkdirSync(join(project.path, "src"))
  writeFileSync(join(project.path, filename), source)
  writeFileSync(
    join(project.path, "biome.json"),
    JSON.stringify({
      overrides: [
        {
          includes: ["src/**/*.{ts,tsx}"],
          plugins: ["./node_modules/@owanturist/signal-dom/use-hook-name.grit"],
        },
      ],
    }),
  )

  const { error, status, stdout, stderr } = spawnSync(
    process.execPath,
    [BIOME, "lint", "--only=plugin", "--reporter=json", filename],
    { cwd: project.path, encoding: "utf8" },
  )

  if (error || !stdout) {
    throw new Error(`Biome exited with status ${status}\n${stderr}`, { cause: error })
  }

  return { status, diagnostics: JSON.parse(stdout).diagnostics }
}

describe("use-hook-name", () => {
  it("reports the helper name and suggests a custom hook name", () => {
    const { status, diagnostics } = lint("function register() { return useEvent(callback) }")

    expect(status).toBe(1)
    expect(diagnostics).toMatchObject([
      {
        severity: "error",
        message: REGISTER_HOOK_NAME_ERROR,
        location: { start: { line: 1, column: 10 }, end: { line: 1, column: 18 } },
      },
    ])
  })

  it("recognizes aliased built-in hooks and wrapped function expressions", () => {
    const { diagnostics } = lint(`
      import { useRef as createRef } from "@owanturist/signal-dom"
      const register = (((() => (createRef)(value)) satisfies Factory))
    `)

    expect(diagnostics.map(({ message }) => message)).toStrictEqual([REGISTER_HOOK_NAME_ERROR])
  })

  it("reports nested helpers at their own declaration", () => {
    const { diagnostics } = lint(`
      function factory() {
        function register() { return dom.useEvent(callback) }
        return register
      }
    `)

    expect(diagnostics.map(({ message }) => message)).toStrictEqual([REGISTER_HOOK_NAME_ERROR])
  })

  it("allows conditional hook calls in components and custom hooks", () => {
    expect(
      lint(`
        function App() { if (enabled) useEvent(callback) }
        function useRegister() { for (const item of items) useCustom(item) }
      `),
    ).toStrictEqual({ status: 0, diagnostics: [] })
  })

  it("allows contextual reads in ordinary helpers", () => {
    expect(lint("function read() { return use(source) }")).toStrictEqual({
      status: 0,
      diagnostics: [],
    })
  })

  it("only runs in files covered by the consumer's override", () => {
    expect(lint("function register() { return useEvent(callback) }", "other.tsx")).toStrictEqual({
      status: 0,
      diagnostics: [],
    })
  })
})
