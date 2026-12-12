// @vitest-environment node

import { checkRule } from "./lint-fixtures"

const FRESH_PROMISE_WARNING = "Pass a cached promise to use() so render retries can reuse it."
const rule = checkRule("no-fresh-promise-in-use", "warning")

describe("component-render", () => {
  it("warns for fresh promise inputs passed directly to use", () => {
    expect(rule.reportFor("Fetch creates a fresh promise each time.")).toBeDefined()
    expect(rule.reportFor("A constructed promise is fresh.")).toBeDefined()
    expect(rule.reportFor("Promise.all creates a new promise.")).toBeDefined()
    expect(rule.highlightAt("read(Promise.resolve(-1))")).toEqual({
      span: "Promise.resolve(-1)",
      message: FRESH_PROMISE_WARNING,
    })
    expect(rule.reportFor("A chain created from a fresh fetch is also fresh.")).toBeDefined()
  })

  it("accepts cached promises, non-promise inputs, and reader functions", () => {
    expect(rule.reportAt("read(ready)")).toBeUndefined()
    expect(rule.reportAt("read(Promise.resolve(ready))")).toBeUndefined()
    expect(rule.reportAt("read(source)")).toBeUndefined()
    expect(rule.reportAt("read(Count)")).toBeUndefined()
    expect(rule.reportAt('read(() => fetch("/data"))')).toBeUndefined()
    expect(rule.reportAt("read(fetch())")).toBeUndefined()
  })
})
