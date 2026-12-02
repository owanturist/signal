import { Signal } from "@owanturist/signal"
import { type CSSProperties, type Node, h } from "@owanturist/signal-dom"

describe("public-types", () => {
  it("checks CSS properties while accepting numeric lengths and custom variables", () => {
    const style: CSSProperties = {
      width: 12,
      opacity: 0.5,
      display: "grid",
      textAlign: "center",
      // biome-ignore lint/style/useNamingConvention: CSS vendor prefixes are case-sensitive
      WebkitTransform: "scale(2)",
      msTransform: "scale(2)",
      "--accent": "red",
      "--columns": 3,
      "--optional": undefined,
    }

    expectTypeOf(<div style={style} />).toExtend<Node>()
    expectTypeOf(h("svg", { style })).toExtend<Node>()
    expectTypeOf(<div style={Signal(style)} />).toExtend<Node>()
    expectTypeOf(<div style="color: red;" />).toExtend<Node>()

    const typo = (
      <div
        style={{
          // @ts-expect-error misspelled CSS properties are rejected
          colour: "red",
        }}
      />
    )
    const alignment = (
      <div
        style={{
          // @ts-expect-error enumerated CSS values remain checked
          textAlign: "middle",
        }}
      />
    )
    const variable = (
      <div
        style={{
          // @ts-expect-error CSS variable values must be strings, numbers, or undefined
          "--accent": false,
        }}
      />
    )
    const prefix = (
      <div
        style={{
          // @ts-expect-error CSS variables require the two-dash prefix
          "-accent": "red",
        }}
      />
    )
    const nested = (
      <div
        style={{
          // @ts-expect-error bind the whole style object rather than individual declarations
          opacity: Signal(0.5),
        }}
      />
    )
    const empty = (
      <div
        // @ts-expect-error null is not part of the public style type
        style={null}
      />
    )
    const binding = (
      <div
        // @ts-expect-error a signal's value must be a valid style
        style={Signal(false)}
      />
    )

    expectTypeOf([typo, alignment, variable, prefix, nested, empty, binding]).toExtend<Node>()
  })
})
