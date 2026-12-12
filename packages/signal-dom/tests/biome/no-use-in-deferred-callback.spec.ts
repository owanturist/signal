// @vitest-environment node

import { checkRule } from "./lint-fixtures"

const DEFERRED_USE_ERROR =
  "Signal DOM's use() requires an active monitor. This deferred callback runs without one. Call use() before scheduling, or read signals with untracked() inside the callback."
const rule = checkRule("no-use-in-deferred-callback", "error")

describe("component-render", () => {
  it("accepts reading before scheduling", () => {
    expect(rule.reportAt("const value = read(source)")).toBeUndefined()
  })
})

describe("use-event-callback", () => {
  it("accepts synchronous reads with the committed event's monitor", () => {
    expect(rule.reportAt("const invoke = useEvent(() => read(source))")).toBeUndefined()
  })
})

describe("effect-callback", () => {
  it("accepts a signal read in a synchronous effect listener", () => {
    expect(rule.reportAt("dom.use(source)")).toBeUndefined()
  })
})

describe("event-handler", () => {
  it("accepts calling a committed event after the native handler suspends", () => {
    expect(rule.reportAt("invoke()")).toBeUndefined()
  })
})

describe("timer-callback", () => {
  it("reports reads in timers and intervals and accepts committed events", () => {
    expect(rule.reportFor("A timer invokes this read through an assertion.")).toBeDefined()
    expect(rule.reportFor("An interval has no context monitor.")).toBeDefined()
    expect(rule.reportFor("The scheduled callback reports this read once.")).toBeDefined()
    expect(rule.reportAt("setTimeout(invoke, 0)")).toBeUndefined()
    expect(rule.reportAt("setTimeout(() => read(source))")).toBeUndefined()
  })
})

describe("microtask-callback", () => {
  it("reports contextual readers and accepts a shadowed use function", () => {
    expect(rule.reportFor("A microtask cannot call a contextual reader.")).toBeDefined()
    expect(rule.reportAt("queueMicrotask(() => use(0))")).toBeUndefined()
  })
})

describe("animation-frame-callback", () => {
  it("reports a promise read inside a named animation frame callback", () => {
    expect(rule.reportFor("A locally declared animation callback is deferred.")).toBeDefined()
  })
})

describe("promise-continuation", () => {
  it("reports reads in fulfillment, rejection, and finally callbacks", () => {
    expect(rule.reportFor("A fulfillment handler cannot read a signal through use.")).toBeDefined()
    expect(rule.reportFor("The second then callback is also deferred.")).toBeDefined()
    expect(rule.reportFor("A catch handler cannot call use.")).toBeDefined()
    expect(rule.reportFor("A finally handler cannot call use.")).toBeDefined()
  })

  it("accepts re-entry through a committed event, untracked reads, and pre-read values", () => {
    expect(rule.reportAt("cached.then(() => invoke())")).toBeUndefined()
    expect(rule.reportAt("cached.then(() => untracked(source))")).toBeUndefined()
    expect(rule.reportAt("cached.then(() => value)")).toBeUndefined()
  })
})

describe("after-await", () => {
  it("reports direct reads after suspension in the same block", () => {
    expect(rule.reportFor("A sequential await ends access to the event monitor.")).toBeDefined()
    expect(rule.reportFor("The identical statement above runs before suspension.")).toBeDefined()
    expect(rule.reportFor("The read follows the await in the same branch.")).toBeDefined()
    expect(rule.highlightAt("return result + read(source)")).toEqual({
      span: "read(source)",
      message: DEFERRED_USE_ERROR,
    })
    expect(rule.reportAt("let result = read(source)")).toBeUndefined()
  })
})
