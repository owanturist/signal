// @vitest-environment node

import { checkRule } from "./lint-fixtures"

const KEYED_ITERATION_ERROR = "Wrap this iteration's work in keyed() with a stable item ID."
const rule = checkRule("use-keyed-in-iteration", "error")

describe("render-iteration", () => {
  it("requires identity for hook registrations in loop statements and array iterators", () => {
    expect(rule.reportFor("An effect registration repeats in a for loop.")).toBeDefined()
    expect(rule.reportFor("An event registration repeats in a for-of loop.")).toBeDefined()
    expect(rule.reportFor("A custom alias repeats in a for-in loop.")).toBeDefined()
    expect(rule.reportFor("A memo registration repeats in a while loop.")).toBeDefined()
    expect(rule.reportFor("A ref registration repeats in a do-while loop.")).toBeDefined()
    expect(rule.reportFor("A custom hook repeats in a forEach callback.")).toBeDefined()
    expect(rule.reportFor("A custom hook repeats in a map callback.")).toBeDefined()
    expect(rule.reportFor("The alias refers to a custom hook named useMemo.")).toBeDefined()
  })

  it("requires identity for returned or accumulated JSX and accepts plain reads", () => {
    expect(
      rule.reportFor("A component key prop does not give the element a keyed scope."),
    ).toBeDefined()
    expect(rule.reportFor("JSX is returned conditionally from the map.")).toBeDefined()
    expect(rule.highlightAt("items.push(<Row key={item} />)")).toEqual({
      span: "<Row key={item} />",
      message: KEYED_ITERATION_ERROR,
    })
    expect(rule.reportAt("use(source)")).toBeUndefined()
    expect(
      rule.reportAt("for (let index = useCounter(); index < rows.length; index++) {"),
    ).toBeUndefined()
  })
})

describe("keyed-callback", () => {
  it("requires per-item keys for hooks and uses the outermost key for a JSX result", () => {
    expect(rule.reportFor("A fixed template key repeats on every iteration.")).toBeDefined()
    expect(rule.reportFor("A signed literal repeats on every iteration.")).toBeDefined()
    expect(rule.reportFor("A literal key repeats on every iteration.")).toBeDefined()
    expect(rule.reportFor("The outer literal key replaces the inner JSX key.")).toBeDefined()
    expect(
      rule.reportFor("A key around the whole loop does not key each registration."),
    ).toBeDefined()
    expect(rule.reportAt("keyed(item, () => customMemo())")).toBeUndefined()
    expect(
      rule.reportAt("return rows.map((item) => dom.keyed(item, () => <Row key={0} />))"),
    ).toBeUndefined()
  })

  it("requires keys on JSX items inside arrays or appended within keyed callbacks", () => {
    expect(
      rule.reportFor(
        "The key scopes the callback, but an array result leaves its JSX items unkeyed.",
      ),
    ).toBeDefined()
    expect(
      rule.reportFor("Prepending the element does not use the callback's result key."),
    ).toBeDefined()
    expect(
      rule.reportAt(
        'rows.flatMap((item) => keyed("same", () => [keyed(item, () => <Row key={item} />)]))',
      ),
    ).toBeUndefined()
  })
})
