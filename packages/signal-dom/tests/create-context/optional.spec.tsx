import {
  type Context,
  type Node,
  type OptionalContext,
  createContext,
} from "@owanturist/signal-dom"

describe("construction", () => {
  it("preserves fallback functions without evaluating them at definition", () => {
    const log: Array<string> = []

    const fallback = () => {
      log.push("called")
      return "ready"
    }
    const First = createContext(fallback)
    const Second = createContext(fallback)

    expect(First).not.toBe(Second)
    expect(log).toStrictEqual([])
  })
})

describe("public-types", () => {
  it("rejects incompatible context value annotations", () => {
    const Broad = createContext<unknown>(123)
    const Narrow = createContext("ready")

    expectTypeOf(Broad).not.toExtend<Context<string>>()
    expectTypeOf(Narrow).not.toExtend<Context<unknown>>()
  })

  it("infers fallbacks and includes explicitly supplied undefined", () => {
    const Text = createContext("fallback")
    const Empty = createContext(undefined)
    const Fallback = createContext("fallback")
    const Optional = createContext<string>(undefined)

    expectTypeOf(Text).toEqualTypeOf<OptionalContext<string>>()
    expectTypeOf(Empty).toEqualTypeOf<OptionalContext<undefined>>()
    expectTypeOf(Fallback).toEqualTypeOf<OptionalContext<string>>()
    expectTypeOf(Optional).toEqualTypeOf<OptionalContext<string | undefined>>()
    expectTypeOf(<Optional value="ready" />).toExtend<Node>()
    expectTypeOf(<Optional value={undefined} />).toExtend<Node>()

    const missing = (
      // @ts-expect-error fallback does not make the provider's value prop optional
      <Text />
    )
    const wrong = (
      <Text
        // @ts-expect-error provider values retain the inferred fallback type
        value={1}
      />
    )

    expectTypeOf([missing, wrong]).toExtend<Node>()
  })
})
