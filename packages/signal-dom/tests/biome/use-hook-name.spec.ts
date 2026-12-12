// @vitest-environment node

import { checkRule } from "./lint-fixtures"

const REGISTER_EVENT_NAME_ERROR =
  "Rename this helper to useRegisterEvent because it calls a Signal DOM hook."
const NESTED_HOOK_NAME_ERROR =
  "Rename this helper to useRegister because it calls a Signal DOM hook."

const rule = checkRule("use-hook-name", "error")

describe("helper-declaration", () => {
  it("reports ordinary helpers that register hooks, including defaults and nested helpers", () => {
    expect(rule.highlightAt("export function registerEvent() {")).toEqual({
      span: "registerEvent",
      message: REGISTER_EVENT_NAME_ERROR,
    })
    expect(rule.highlightAt("function register() {")).toEqual({
      span: "register",
      message: NESTED_HOOK_NAME_ERROR,
    })
    expect(rule.reportFor("The default parameter registers a built-in hook.")).toBeDefined()
    expect(rule.reportFor("An arrow's default calls an aliased custom hook.")).toBeDefined()
  })

  it("accepts ordinary helpers that only read through use", () => {
    expect(rule.reportAt("export const context = () => use(Count)")).toBeUndefined()
    expect(rule.reportAt("export const readCached = () => use(cached)")).toBeUndefined()
    expect(rule.reportAt("export const aliasedRead = () => useValue(source)")).toBeUndefined()
    expect(
      rule.reportAt("export const readWithMonitor = () => use((monitor) => source.read(monitor))"),
    ).toBeUndefined()
  })
})

describe("component-render", () => {
  it("accepts conditional hook registration in the component and its custom hook", () => {
    expect(
      rule.reportAt("export const App = ({ enabled }: { enabled: boolean }) => {"),
    ).toBeUndefined()
    expect(rule.reportAt("export function useOptional(enabled: boolean) {")).toBeUndefined()
  })
})

describe("consumer-configuration", () => {
  const grit = checkRule("use-hook-name", "error", {
    plugin: "./node_modules/@owanturist/signal-dom/use-hook-name.grit",
  })

  it("loads the syntax-based hook naming rule by its Grit file path", () => {
    expect(grit.highlightAt("export function registerEvent() {")).toEqual({
      span: "registerEvent",
      message: REGISTER_EVENT_NAME_ERROR,
    })
  })
})
