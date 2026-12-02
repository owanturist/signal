import { type Node, h, mount, snapshot, useRef } from "@owanturist/signal-dom"

import { text } from "../helpers"

describe("construction", () => {
  it("defers the body and hooks until mounting", () => {
    const log: Array<string> = []

    const App = ({ prefix }: { prefix: string }) => {
      log.push("render")

      const suffix = useRef("!")

      return h("span", {}, [prefix, suffix])
    }

    const node = h(App, { prefix: "hello " })

    expect(node.kind).toBe("component")
    expect(node.type).toBe(App)
    expect(log).toStrictEqual([])

    const root = mount(node)

    expect(snapshot(root)).toStrictEqual({
      tag: "span",
      props: {},
      children: ["hello ", "!"],
    })
    expect(log).toStrictEqual(["render"])

    root.unmount()
  })
})

describe("children", () => {
  it("lets explicit children override props.children", () => {
    const log: Array<string> = []

    const App = (props: { children?: string }) => {
      log.push(props.children ?? "")

      return props.children
    }

    const root = mount(h(App, { children: "previous" }, "next"))

    expect(snapshot(root)).toBe("next")
    expect(log).toStrictEqual(["next"])

    root.unmount()
  })
})

describe("public-types", () => {
  it("accepts typed props or no props", () => {
    const Empty = () => <span>empty</span>

    const Sum = ({ left, right, label }: { left: number; right: number; label?: string }) => (
      <span>
        {" "}
        {label ?? "sum"}:{left + right}
      </span>
    )

    const Card = ({ title, children }: { title: string; children: ReadonlyArray<Node> }) => (
      <div>
        <span>{title}</span>
        {children}
      </div>
    )

    const root = mount(
      <Card title="title ">
        <Empty />
        <Sum left={1} right={2} />
        <Sum left={3} right={4} label="total" />
      </Card>,
    )

    expect(text(root)).toBe("title empty sum:3 total:7")

    expectTypeOf(Empty).parameters.toEqualTypeOf<[]>()
    expectTypeOf(Sum).parameters.toEqualTypeOf<[{ left: number; right: number; label?: string }]>()
    expectTypeOf(Card).parameters.toEqualTypeOf<
      [{ title: string; children: ReadonlyArray<Node> }]
    >()
  })

  it("infers generic component props without losing their relationships", () => {
    const Content = <TValue,>({
      value,
      render,
    }: {
      value: TValue
      render: (value: TValue) => Node
    }) => render(value)

    expectTypeOf(h(Content, { value: 1, render: (value: number) => value })).toExtend<Node>()

    h(
      // @ts-expect-error the renderer must accept the supplied value type
      Content,
      {
        value: 1,
        render: (value: string) => value,
      },
    )
    h(Content, {
      value: 1,
      render: (value: number) => value,
      // @ts-expect-error generic inference does not introduce undeclared props
      unexpected: true,
    })
    h(Content, {
      value: 1,
      render: (value: number) => value,
      // @ts-expect-error generic inference does not introduce implicit children
      children: "extra",
    })
  })

  it("preserves literal values for constrained generic component props", () => {
    const Content = <TValue extends string>({
      value,
      render,
    }: {
      value: TValue
      render: (value: TValue) => Node
    }) => render(value)

    expectTypeOf(h(Content, { value: "ready", render: (value: "ready") => value })).toExtend<Node>()

    h(
      // @ts-expect-error the renderer must accept the supplied literal value
      Content,
      {
        value: "ready",
        render: (value: "other") => value,
      },
    )
  })

  it("preserves discriminated props when children are supplied separately", () => {
    const Content = (
      props:
        | { kind: "text"; label: string; children: string }
        | { kind: "count"; value: number; children: number },
    ) => props.children

    expectTypeOf(h(Content, { kind: "text", label: "ready" }, "child")).toExtend<Node>()
    expectTypeOf(h(Content, { kind: "count", value: 1 }, 2)).toExtend<Node>()

    h(
      Content,
      {
        kind: "text",
        label: "ready",
      },
      // @ts-expect-error the text branch requires string children
      1,
    )
    h(
      Content,
      {
        kind: "count",
        value: 1,
      },
      // @ts-expect-error the count branch requires number children
      "child",
    )
    h(
      Content,
      {
        kind: "text",
        // @ts-expect-error props from the other branch do not satisfy the text branch
        value: 1,
      },
      "child",
    )
    h(
      Content,
      {
        kind: "text",
        label: "ready",
        // @ts-expect-error the selected branch does not gain the other branch's props
        value: 1,
      },
      "child",
    )
  })
})
