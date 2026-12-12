// @vitest-environment node

import { checkRule } from "./lint-fixtures"

const NESTED_HOOK_NAME_ERROR =
  "Rename this helper to useRegister because it calls a Signal DOM hook."

const rule = checkRule("use-hook-name", "error", { filename: "use-hook-name-bindings.tsx" })

describe("helper-declaration", () => {
  it("resolves shadowed import aliases before deciding whether a helper registers hooks", () => {
    expect(rule.reportFor("The ordinary helper calls the aliased library hook.")).toBeDefined()
    expect(rule.highlightAt("function register() {")).toEqual({
      span: "register",
      message: NESTED_HOOK_NAME_ERROR,
    })
    expect(
      rule.reportAt("export function read(createRef: () => number, counter: () => number) {"),
    ).toBeUndefined()
    expect(
      rule.reportAt("export function readContext(context: Parameters<typeof useValue>[0]) {"),
    ).toBeUndefined()
  })
})
