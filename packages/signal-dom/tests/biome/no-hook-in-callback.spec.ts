// @vitest-environment node

import { checkRule } from "./lint-fixtures"

const CALLBACK_HOOK_ERROR = "Move this hook registration into component rendering."
const rule = checkRule("no-hook-in-callback", "error")

describe("use-reader-callback", () => {
  it("rejects built-in and custom hooks and accepts nested reads", () => {
    expect(rule.reportFor("Built-in registration in a use reader.")).toBeDefined()
    expect(rule.reportFor("Custom registration in a use reader.")).toBeDefined()
    expect(rule.reportAt("return source.read(monitor) + use(Count)")).toBeUndefined()
  })
})

describe("use-ref-initializer", () => {
  it("rejects built-in and custom hooks in a ref initializer", () => {
    expect(rule.reportFor("Built-in registration in a ref initializer.")).toBeDefined()
    expect(rule.reportFor("Custom registration in a ref initializer.")).toBeDefined()
  })
})

describe("use-memo-factory", () => {
  it("rejects built-in and custom hooks in a memo factory", () => {
    expect(rule.reportFor("Built-in registration in a memo factory.")).toBeDefined()
    expect(rule.reportFor("Custom registration in a memo factory.")).toBeDefined()
  })
})

describe("use-event-callback", () => {
  it("rejects registrations through synchronous throw assertions", () => {
    expect(rule.reportFor("An assertion invokes a built-in hook in an event.")).toBeDefined()
    expect(rule.highlightAt("expect(useCounter).toThrowError()")).toEqual({
      span: "useCounter",
      message: CALLBACK_HOOK_ERROR,
    })
    expect(rule.reportAt("const Child = () => useCounter()")).toBeUndefined()
  })
})

describe("effect-callback", () => {
  it("rejects built-in and custom hooks in inline and named listeners", () => {
    expect(rule.reportFor("Built-in registration in an effect listener.")).toBeDefined()
    expect(rule.reportFor("Custom registration in an effect listener.")).toBeDefined()
    expect(rule.reportFor("This named listener executes as an effect.")).toBeDefined()
  })

  it("identifies custom hooks named like built-ins, including aliases and methods", () => {
    expect(rule.reportFor("The local useMemo is a custom hook.")).toBeDefined()
    expect(rule.reportFor("The imported useMemo alias also registers a custom hook.")).toBeDefined()
    expect(
      rule.reportFor("The imported useEvent alias also registers a custom hook."),
    ).toBeDefined()
    expect(rule.reportFor("Calling the custom useEvent method registers a hook.")).toBeDefined()
  })
})

describe("effect-cleanup", () => {
  it("rejects built-in and custom hooks in cleanup, including from named listeners", () => {
    expect(rule.reportFor("Built-in registration in effect cleanup.")).toBeDefined()
    expect(rule.reportFor("An aliased custom hook in effect cleanup.")).toBeDefined()
    expect(rule.reportFor("The named effect returns this inline cleanup.")).toBeDefined()
    expect(rule.reportFor("A named effect returns this named cleanup.")).toBeDefined()
  })
})

describe("dom-ref-callback", () => {
  it("rejects built-in and custom hooks in native ref callbacks", () => {
    expect(rule.reportFor("Built-in registration in a native ref callback.")).toBeDefined()
    expect(rule.reportFor("Custom registration in a native ref callback.")).toBeDefined()
  })
})

describe("event-handler", () => {
  it("rejects built-in and custom hooks in native event handlers", () => {
    expect(rule.reportFor("Built-in registration in a native JSX handler.")).toBeDefined()
    expect(rule.reportFor("Custom registration in a native JSX handler.")).toBeDefined()
  })
})

describe("render-callback-prop", () => {
  it("accepts hook registration in a render callback executed by a child", () => {
    expect(rule.reportAt("<Widget render={() => useCounter()} />")).toBeUndefined()
  })
})

describe("lazy-loader", () => {
  it("rejects built-in and custom hooks in lazy loaders", () => {
    expect(rule.reportFor("Built-in registration in a lazy loader.")).toBeDefined()
    expect(rule.reportFor("Custom registration in a lazy loader.")).toBeDefined()
  })
})

describe("memo-comparator", () => {
  it("rejects built-in and custom hooks in memo comparators", () => {
    expect(rule.reportFor("Built-in registration in a memo comparator.")).toBeDefined()
    expect(rule.reportFor("Custom registration in a memo comparator.")).toBeDefined()
  })
})
