// @vitest-environment node

import { checkRule } from "./lint-fixtures"

const EVENT_RENDER_ERROR =
  "Call this useEvent callback after rendering, such as from an effect or event handler."
const rule = checkRule("no-event-call-during-render", "error")

describe("component-render", () => {
  it("reports local, aliased and immediately invoked events and follows local helpers", () => {
    expect(rule.reportFor("A local event is called during render.")).toBeDefined()
    expect(rule.reportFor("An event is called immediately.")).toBeDefined()
    expect(rule.reportFor("The local alias is the same event.")).toBeDefined()
    expect(rule.reportFor("This custom hook returns a useEvent callback.")).toBeDefined()
    expect(
      rule.reportFor("A local helper invokes the event when called from another component."),
    ).toBeDefined()
    expect(rule.highlightAt("expect(save).toThrow()")).toEqual({
      span: "save",
      message: EVENT_RENDER_ERROR,
    })
  })
})

describe("use-reader-callback", () => {
  it("distinguishes the render reader from an effect reader", () => {
    expect(rule.reportFor("A named reader runs during render.")).toBeDefined()
    expect(rule.reportAt("use(() => save())")).toBeUndefined()
  })
})

describe("use-ref-initializer", () => {
  it("reports event calls from inline and named initializers", () => {
    expect(rule.reportFor("A ref initializer runs during render.")).toBeDefined()
    expect(rule.reportFor("A named ref initializer runs during render.")).toBeDefined()
  })
})

describe("use-memo-factory", () => {
  it("reports event calls from inline and named factories", () => {
    expect(rule.reportFor("A memo factory runs during render.")).toBeDefined()
    expect(rule.reportFor("A named memo factory runs during render.")).toBeDefined()
  })
})

describe("effect-callback", () => {
  it("accepts event calls and recognizes listeners whose names resemble components and hooks", () => {
    expect(rule.reportAt("postCommit()")).toBeUndefined()
    expect(rule.reportAt("save.call(undefined)")).toBeUndefined()
    expect(rule.reportAt("save.apply(undefined)")).toBeUndefined()
  })
})

describe("dom-ref-callback", () => {
  it("accepts calling an event during ref attachment", () => {
    expect(rule.reportAt("alias()")).toBeUndefined()
  })
})

describe("event-handler", () => {
  it("accepts passing the event as a handler and invoking it inside a handler", () => {
    expect(rule.reportAt("onClick={save}")).toBeUndefined()
    expect(rule.reportAt('<button type="button" onClick={() => invoke()}>')).toBeUndefined()
  })
})

describe("timer-callback", () => {
  it("accepts calling an event in a later timer", () => {
    expect(rule.reportAt("setTimeout(() => save(), 0)")).toBeUndefined()
  })
})

describe("keyed-callback", () => {
  it("reports event calls when the keyed callback runs during render", () => {
    expect(rule.reportFor("A keyed callback keeps its caller's render context.")).toBeDefined()
  })
})

describe("readable-read", () => {
  it("reports event calls in a native property signal reader", () => {
    expect(rule.reportFor("A native prop's signal reader executes during rendering.")).toBeDefined()
  })
})

describe("memo-comparator", () => {
  it("reports event calls from inline and named comparators", () => {
    expect(rule.reportFor("A memo comparator executes during rendering.")).toBeDefined()
    expect(rule.reportFor("A named memo comparator runs during render.")).toBeDefined()
  })
})
