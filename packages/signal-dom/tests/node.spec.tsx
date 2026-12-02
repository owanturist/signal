import { Signal } from "@owanturist/signal"
import type { Node } from "@owanturist/signal-dom"

describe("public-types", () => {
  it("accepts renderable values and nested signal children", () => {
    expectTypeOf<string | number | boolean | null | undefined>().toExtend<Node>()
    expectTypeOf<ReadonlyArray<Node>>().toExtend<Node>()
    expectTypeOf(Signal("text")).toExtend<Node>()
    expectTypeOf(Signal<Node>([<div />, Signal(1)])).toExtend<Node>()
    expectTypeOf(<div />).toExtend<Node>()
  })

  it("excludes promises, functions, DOM elements, and arbitrary objects", () => {
    expectTypeOf<Promise<string>>().not.toExtend<Node>()
    expectTypeOf<() => Node>().not.toExtend<Node>()
    expectTypeOf<HTMLDivElement>().not.toExtend<Node>()
    expectTypeOf<{ value: string }>().not.toExtend<Node>()
    expectTypeOf<Signal<Promise<string>>>().not.toExtend<Node>()
  })
})
