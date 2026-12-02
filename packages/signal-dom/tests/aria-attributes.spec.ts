import type { ReadableSignal } from "@owanturist/signal"
import type { AriaAttributes, AriaRole, Bindable } from "@owanturist/signal-dom"

describe("public-types", () => {
  it("checks plain boolean tokens, enumerated tokens, and numeric values by default", () => {
    expectTypeOf<AriaAttributes["aria-hidden"]>().toEqualTypeOf<
      boolean | "false" | "true" | undefined
    >()
    expectTypeOf<AriaAttributes["aria-live"]>().toEqualTypeOf<
      "assertive" | "off" | "polite" | undefined
    >()
    expectTypeOf<AriaAttributes["aria-valuenow"]>().toEqualTypeOf<number | undefined>()
    expectTypeOf<ReadableSignal<boolean>>().not.toExtend<AriaAttributes["aria-hidden"]>()
    expectTypeOf<number>().not.toExtend<AriaAttributes["aria-hidden"]>()
    expectTypeOf<"loud">().not.toExtend<AriaAttributes["aria-live"]>()
    expectTypeOf<null>().not.toExtend<AriaAttributes["aria-label"]>()
  })

  it("enables matching signal values only when the bindable generic is true", () => {
    expectTypeOf<AriaAttributes<true>["aria-label"]>().toEqualTypeOf<Bindable<string | undefined>>()
    expectTypeOf<ReadableSignal<boolean>>().toExtend<AriaAttributes<true>["aria-hidden"]>()
    expectTypeOf<ReadableSignal<number>>().toExtend<AriaAttributes<true>["aria-valuenow"]>()
    expectTypeOf<ReadableSignal<"polite">>().toExtend<AriaAttributes<true>["aria-live"]>()
    expectTypeOf<ReadableSignal<number>>().not.toExtend<AriaAttributes<true>["aria-hidden"]>()
    expectTypeOf<ReadableSignal<"loud">>().not.toExtend<AriaAttributes<true>["aria-live"]>()
    expectTypeOf<ReadableSignal<null>>().not.toExtend<AriaAttributes<true>["aria-label"]>()
  })

  it("accepts known accessibility roles without an arbitrary string fallback", () => {
    expectTypeOf<"button" | "dialog" | "status">().toExtend<AriaRole>()
    expectTypeOf<"unknown-role">().not.toExtend<AriaRole>()
    expectTypeOf<Extract<null | undefined, AriaRole>>().toEqualTypeOf<never>()
  })
})
