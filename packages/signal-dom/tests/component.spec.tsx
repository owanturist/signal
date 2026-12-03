import { Signal } from "@owanturist/signal"
import { type Component, type ElementProps, type Node, h, lazy } from "@owanturist/signal-dom"

describe("public-types", () => {
  it("allows an optional, writable display name", () => {
    const Label: Component = () => null
    expectTypeOf(Label.displayName).toEqualTypeOf<string | undefined>()
    Label.displayName = "Label"
    expectTypeOf(<Label />).toExtend<Node>()
  })

  it("accepts every renderable result without adding implicit children", () => {
    const Text: Component<{ label: string }> = ({ label }) => label
    const Empty: Component = () => null
    const InferredEmpty = () => null
    const Nested: Component<{ children: Node }> = ({ children }) => [children, Signal("text")]

    expectTypeOf(Text).returns.toEqualTypeOf<Node>()
    expectTypeOf(<Text label="hello" />).toExtend<Node>()
    expectTypeOf(<Empty />).toExtend<Node>()
    expectTypeOf(h(Empty)).toExtend<Node>()
    expectTypeOf(<Nested>child</Nested>).toExtend<Node>()

    const children = (
      // @ts-expect-error children must be explicitly declared
      <Text label="hello">child</Text>
    )
    const missing = (
      // @ts-expect-error children remain required when declared as required
      <Nested />
    )
    const extra = (
      <Empty
        // @ts-expect-error component props do not gain an open index signature
        unexpected="value"
      />
    )
    const inferredExtra = (
      <InferredEmpty
        // @ts-expect-error inferred components without props reject undeclared props
        unexpected="value"
      />
    )
    h(
      InferredEmpty,
      // @ts-expect-error h also rejects props on a component with no parameters
      {
        unexpected: "value",
      },
    )
    h(
      InferredEmpty,
      {},
      // @ts-expect-error h does not introduce children on a component with no parameters
      "child",
    )

    expectTypeOf(children).toExtend<Node>()
    expectTypeOf(missing).toExtend<Node>()
    expectTypeOf(extra).toExtend<Node>()
    expectTypeOf(inferredExtra).toExtend<Node>()
  })

  it("extracts component and intrinsic props for wrappers and slots", () => {
    const Item: Component<{ label: string; children?: Node }> = ({ label }) => label
    const Slot: Component<{ render: Component<{ label: string }> }> = ({ render }) =>
      h(render, { label: "slot" })

    expectTypeOf<ElementProps<typeof Item>>().toEqualTypeOf<{
      label: string
      children?: Node
    }>()
    expectTypeOf(<Slot render={Item} />).toExtend<Node>()

    const invalid = (
      <Slot
        // @ts-expect-error slots retain the component's accepted props
        render={(_props: { count: number }) => null}
      />
    )

    expectTypeOf(invalid).toExtend<Node>()
  })

  it("allows custom components to declare a class prop", () => {
    const Card: Component<{ class: string }> = ({ class: className }) => (
      <div className={className} />
    )

    expectTypeOf(<Card class="card" />).toExtend<Node>()
  })

  it("checks render callback children without treating them as renderable values", () => {
    const Slot: Component<{ children: (label: string) => Node }> = ({ children }) =>
      children("slot")

    expectTypeOf(
      <Slot>
        {(label) => {
          expectTypeOf(label).toEqualTypeOf<string>()
          return <span>{label}</span>
        }}
      </Slot>,
    ).toExtend<Node>()
    expectTypeOf(h(Slot, { children: (label) => label })).toExtend<Node>()

    const invalid = (
      <Slot>
        {/* @ts-expect-error callback children retain their parameter types */}
        {(_count: number) => null}
      </Slot>
    )

    expectTypeOf(invalid).toExtend<Node>()
  })

  it("checks declared children through h and lazy", () => {
    const Text: Component<{ label: string }> = ({ label }) => label
    const Heading: Component<{ children: string }> = ({ children }) => children
    const LazyText = lazy(() => Promise.resolve({ default: Text }))

    expectTypeOf(h(Heading, { children: "title" })).toExtend<Node>()
    expectTypeOf(h(Heading, {}, "title")).toExtend<Node>()
    expectTypeOf(<LazyText label="loaded" />).toExtend<Node>()

    h(Text, {
      label: "hello",
      // @ts-expect-error h does not add undeclared children
      children: "child",
    })
    h(
      Text,
      // @ts-expect-error separate children must be declared by the component
      {
        label: "hello",
      },
      "child",
    )
    h(
      Heading,
      {},
      // @ts-expect-error separate children retain their declared value type
      1,
    )
    h(
      Heading,
      // @ts-expect-error required children cannot be omitted
      {},
    )
    const invalid = (
      // @ts-expect-error lazy preserves the absence of a children prop
      <LazyText label="loaded">child</LazyText>
    )

    expectTypeOf(invalid).toExtend<Node>()
  })

  it("preserves tuple order and length for separately supplied children", () => {
    const Pair: Component<{ children: readonly [number, string] }> = ({ children }) => children

    expectTypeOf(h(Pair, {}, 1, "second")).toExtend<Node>()
    expectTypeOf(h(Pair, {}, [1, "second"])).toExtend<Node>()

    h(
      Pair,
      {},
      // @ts-expect-error separate tuple children retain their order
      "first",
      2,
    )
    h(
      Pair,
      {},
      // @ts-expect-error separate tuple children retain their length
      1,
      "second",
      "third",
    )
  })
})
