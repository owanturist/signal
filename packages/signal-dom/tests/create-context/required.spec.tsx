import {
  type Context,
  type Node,
  type RequiredContext,
  createContext,
  h,
} from "@owanturist/signal-dom"

describe("construction", () => {
  it("creates distinct provider definitions without executing descendants", () => {
    const log: Array<string> = []

    const First = createContext<string>()
    const Second = createContext<string>()

    const Content = () => {
      log.push("render")
      return null
    }

    const node = (
      <First value="first">
        <Content />
      </First>
    )

    expect(First).not.toBe(Second)
    expect(node.kind).toBe("component")
    expect(log).toStrictEqual([])
  })
})

describe("public-types", () => {
  it("rejects incompatible value types and optional contexts in required annotations", () => {
    const Broad = createContext<unknown>()
    const Narrow = createContext<string>()
    const Optional = createContext(undefined)

    expectTypeOf(Broad).not.toExtend<RequiredContext<string>>()
    expectTypeOf(Narrow).not.toExtend<RequiredContext<unknown>>()
    expectTypeOf(Optional).not.toExtend<RequiredContext<undefined>>()
    expectTypeOf(Broad).not.toExtend<Context<string>>()
  })

  it("requires the declared value while allowing explicit undefined value types", () => {
    const Required = createContext<string>()
    const Undefined = createContext<string | undefined>()

    expectTypeOf(Required).toEqualTypeOf<RequiredContext<string>>()
    expectTypeOf(Required).toExtend<Context<string>>()
    expectTypeOf(<Required value="ready" />).toExtend<Node>()
    expectTypeOf(<Undefined value={undefined} />).toExtend<Node>()
    expectTypeOf(h(Required, { value: "ready" })).toExtend<Node>()

    const missing = (
      // @ts-expect-error required provider values cannot be omitted
      <Required />
    )
    const wrong = (
      <Required
        // @ts-expect-error values retain the context's declared type
        value={1}
      />
    )

    expectTypeOf([missing, wrong]).toExtend<Node>()
  })
})
