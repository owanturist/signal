// biome-ignore lint/correctness/noNodejsModules: Runs the packaged Biome CLI on real source files.
import { spawnSync } from "node:child_process"
// biome-ignore lint/correctness/noNodejsModules: Builds an isolated consumer project for Biome.
import fs from "node:fs"
// biome-ignore lint/correctness/noNodejsModules: Builds an isolated consumer project for Biome.
import { tmpdir } from "node:os"
// biome-ignore lint/correctness/noNodejsModules: Builds an isolated consumer project for Biome.
import { join } from "node:path"
// biome-ignore lint/correctness/noNodejsModules: Uses the current Node.js executable to run Biome.
import process from "node:process"
// biome-ignore lint/correctness/noNodejsModules: Resolves fixture, package, and CLI paths.
import { fileURLToPath } from "node:url"

const PACKAGE_NAME = "@owanturist/signal-dom"
const PRESET = `${PACKAGE_NAME}/presets/recommended`
const BIOME = fileURLToPath(import.meta.resolve("@biomejs/biome/bin/biome"))
const PACKAGE = fileURLToPath(new URL("../../", import.meta.url))
const FIXTURES = fileURLToPath(new URL("./cases/", import.meta.url))
const SUPPRESSION =
  /^\s*\/\/ biome-ignore lint\/plugin\/@owanturist\/signal-dom\/(?<rule>[\w-]+): .+/u

type Severity = "error" | "warning"
interface Position {
  line: number
  column: number
}
interface Diagnostic {
  message: string
  severity: Severity
  location: { path: string; start?: Position; end?: Position }
}

function fixture(filename: string) {
  return fs.readFileSync(join(FIXTURES, filename), "utf8")
}

function exposeDiagnostics(source: string) {
  const lines = source.split("\n")
  const expected = lines.flatMap((line, index) => {
    const rule = SUPPRESSION.exec(line)?.groups?.rule
    return rule === undefined ? [] : [{ rule, line: index + 2 }]
  })
  const unannotated = lines.map((line) => (SUPPRESSION.test(line) ? "" : line)).join("\n")
  return { expected, unannotated }
}

function lint(plugin: string, files: Record<string, string>, directory = "src") {
  using project = fs.mkdtempDisposableSync(join(tmpdir(), "signal-dom-biome-"))
  const scope = join(project.path, "node_modules", "@owanturist")

  fs.mkdirSync(scope, { recursive: true })
  fs.symlinkSync(PACKAGE, join(scope, "signal-dom"), "junction")
  fs.mkdirSync(join(project.path, directory))
  for (const [name, source] of Object.entries(files)) {
    fs.writeFileSync(join(project.path, directory, name), source)
  }
  fs.writeFileSync(
    join(project.path, "biome.json"),
    JSON.stringify({ overrides: [{ includes: ["src/**/*.{ts,tsx}"], plugins: [plugin] }] }),
  )

  const { error, status, stdout, stderr } = spawnSync(
    process.execPath,
    [BIOME, "lint", "--only=plugin", "--max-diagnostics=none", "--reporter=json", directory],
    { cwd: project.path, encoding: "utf8" },
  )
  if (error || status === null || !stdout || stderr.includes("errored:")) {
    throw new Error(`Biome exited with status ${status}\n${stderr}`, { cause: error })
  }

  const result: { diagnostics: Array<Diagnostic> } = JSON.parse(stdout)
  return { status, diagnostics: result.diagnostics }
}

function ruleDiagnostics(
  rule: string,
  severity: Severity,
  { plugin = `${PACKAGE_NAME}/${rule}`, filename = `${rule}.tsx` } = {},
) {
  const annotated = fixture(filename)
  const { expected, unannotated } = exposeDiagnostics(annotated)
  const { diagnostics } = lint(plugin, {
    [filename]: unannotated,
    "custom-hooks.ts": fixture("custom-hooks.ts"),
  })

  const reports = diagnostics.map(({ severity: level, location }) => ({
    severity: level,
    path: location.path,
    line: location.start?.line ?? 0,
  }))
  return {
    diagnostics,
    source: unannotated,
    annotated,
    reports: reports.sort((left, right) => left.line - right.line),
    expected: expected.map(({ rule: ignoredRule, line }) => {
      if (ignoredRule !== rule) {
        throw new Error(`${filename}:${line - 1} names ${ignoredRule}, expected ${rule}`)
      }
      return { severity, path: `src/${filename}`, line }
    }),
  }
}

function fixtureLine(lines: Array<string>, sourceLine: string) {
  const index = lines.findIndex((line) => line.trim() === sourceLine)
  if (index === -1) {
    throw new Error(`Missing fixture line ${sourceLine}`)
  }
  return index + 1
}

function consumerFixtures() {
  return Object.fromEntries(fs.readdirSync(FIXTURES).map((name) => [name, fixture(name)]))
}

function checkRule(
  rule: string,
  severity: Severity,
  options?: Parameters<typeof ruleDiagnostics>[2],
) {
  let result: ReturnType<typeof ruleDiagnostics>
  beforeAll(() => {
    result = ruleDiagnostics(rule, severity, options)
    expect(result.reports).toEqual(result.expected)
  })

  function reportAtLine(line: number) {
    return result.diagnostics.find(({ location }) => location.start?.line === line)
  }

  return {
    reportFor(reason: string) {
      const lines = result.annotated.split("\n")
      const directive = `// biome-ignore lint/plugin/${PACKAGE_NAME}/${rule}: ${reason}`
      return reportAtLine(fixtureLine(lines, directive) + 1)
    },
    reportAt(sourceLine: string) {
      return reportAtLine(fixtureLine(result.source.split("\n"), sourceLine))
    },
    highlightAt(sourceLine: string) {
      const lines = result.source.split("\n")
      const line = fixtureLine(lines, sourceLine)
      const report = reportAtLine(line)
      const start = report?.location.start
      const end = report?.location.end
      if (report && start && end?.line === start.line) {
        return {
          message: report.message,
          span: lines[line - 1]?.slice(start.column - 1, end.column - 1),
        }
      }
      return undefined
    },
  }
}

export { PRESET, checkRule, consumerFixtures, exposeDiagnostics, lint }
