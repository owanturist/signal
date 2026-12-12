// @vitest-environment node

import { PRESET, consumerFixtures, exposeDiagnostics, lint } from "./lint-fixtures"

describe("consumer-configuration", () => {
  it("runs the annotated consumer fixtures without diagnostics", () => {
    const files = consumerFixtures()
    expect(lint(PRESET, files)).toStrictEqual({ status: 0, diagnostics: [] })
  })

  it("loads the packaged rules only in the consumer override", () => {
    const cases = Object.entries(consumerFixtures()).map(([name, source]) => ({
      name,
      ...exposeDiagnostics(source),
    }))
    const files = Object.fromEntries(cases.map(({ name, unannotated }) => [name, unannotated]))
    const expected = cases.flatMap(({ name, expected: sites }) =>
      sites.map(({ rule, line }) => ({
        path: `src/${name}`,
        line,
        severity: rule === "no-fresh-promise-in-use" ? "warning" : "error",
      })),
    )

    const { status, diagnostics } = lint(PRESET, files)
    const reported = diagnostics.map(({ severity, location }) => ({
      path: location.path,
      line: location.start?.line,
      severity,
    }))
    expect(status).toBe(1)
    expect(reported).toHaveLength(expected.length)
    expect(reported).toEqual(expect.arrayContaining(expected))
    expect(lint(PRESET, files, "outside")).toStrictEqual({ status: 0, diagnostics: [] })
  })
})
