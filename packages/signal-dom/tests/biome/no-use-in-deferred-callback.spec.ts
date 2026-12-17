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

  it("reports reads after branches that may suspend and accepts paths that return first", () => {
    expect(rule.reportFor("The read follows an if branch that may suspend.")).toBeDefined()
    expect(rule.reportFor("The read follows an else branch that may suspend.")).toBeDefined()
    expect(rule.reportAt("result = read(source)")).toBeUndefined()
    expect(rule.reportAt("const synchronous = read(source)")).toBeUndefined()
  })

  it("accepts reads after branches that cannot suspend the callback", () => {
    expect(rule.reportAt("const unsuspended = read(source) + offset")).toBeUndefined()
    expect(rule.reportAt("const outerRead = read(source)")).toBeUndefined()
  })

  it("follows evaluation order through expressions", () => {
    expect(rule.reportFor("An await nested in an initializer expression suspends.")).toBeDefined()
    expect(rule.reportFor("An await in a call argument suspends.")).toBeDefined()
    expect(rule.highlightAt("return read(await sources)")).toEqual({
      span: "read(await sources)",
      message: DEFERRED_USE_ERROR,
    })
    expect(rule.reportFor("A conditional operand may suspend.")).toBeDefined()
    expect(rule.reportFor("A short-circuit operand may suspend.")).toBeDefined()
    expect(rule.reportAt("const before = read(source) + (await cached)")).toBeUndefined()
    expect(rule.reportAt("const other = flag ? await cached : read(source)")).toBeUndefined()
  })

  it("carries suspension into later loop iterations and past loop exits", () => {
    expect(rule.reportFor("A later iteration starts after the previous await.")).toBeDefined()
    expect(rule.reportFor("A while test runs again after the body suspends.")).toBeDefined()
    expect(rule.reportFor("Continue carries the suspension into the next iteration.")).toBeDefined()
    expect(rule.reportFor("Break carries the suspension past the loop.")).toBeDefined()
    expect(rule.reportAt("const current = read(source) + item")).toBeUndefined()
    expect(rule.reportFor("Each for await step suspends before the body.")).toBeDefined()
    expect(rule.reportFor("Leaving a for await loop suspends.")).toBeDefined()
    expect(rule.reportFor("A labeled break carries the suspension.")).toBeDefined()
  })

  it("follows suspension through try, catch, finally, and switch clauses", () => {
    expect(rule.reportFor("The catch clause may start after the try block suspends.")).toBeDefined()
    expect(rule.reportFor("The finally clause also runs after an early return.")).toBeDefined()
    expect(rule.reportAt("log(read(Count))")).toBeUndefined()
    expect(rule.reportFor("A suspended case falls through.")).toBeDefined()
    expect(rule.reportFor("A suspended case breaks out of the switch.")).toBeDefined()
  })

  it("checks inline iterator callbacks with the enclosing callback", () => {
    expect(rule.reportFor("An inline iterator callback runs after the await.")).toBeDefined()
    expect(rule.reportAt("return async () => read(source)")).toBeUndefined()
  })
})
