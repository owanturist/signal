import { type Node, h, mount, snapshot } from "@owanturist/signal-dom"

// @vitest-environment node

describe("construction", () => {
  it.each([
    { label: "absent", node: h("div") },
    { label: "null", node: h("div", null) },
  ])("accepts $label props without children", ({ node }) => {
    const root = mount(node)

    expect(snapshot(root)).toStrictEqual({ tag: "div", props: {}, children: [] })

    root.unmount()
  })

  it("passes separate children to elements and components in order", () => {
    const log: Array<Node> = []

    const Content = ({ children }: { children?: Node }) => {
      log.push(children)

      return children
    }

    const root = mount(
      h("div", null, "before", h(Content, {}, "first", 2, h("span", null, "third")), "after"),
    )

    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: {},
      children: ["before", "first", "2", { tag: "span", props: {}, children: ["third"] }, "after"],
    })
    expect(log).toStrictEqual([["first", 2, h("span", null, "third")]])

    root.unmount()
  })
})

describe("children", () => {
  it("lets explicit undefined replace props.children for elements and components", () => {
    const log: Array<Node> = []

    const Content = ({ children }: { children?: Node }) => {
      log.push(children)

      return children
    }

    const root = mount([
      h("div", { children: "previous" }, undefined),
      h(Content, { children: "previous" }, undefined),
    ])

    expect(snapshot(root)).toStrictEqual([{ tag: "div", props: {}, children: [] }])
    expect(log).toStrictEqual([undefined])

    root.unmount()
  })
})

describe("public-types", () => {
  it("infers component props and native refs while checking separate children", () => {
    const Content = ({ count, children }: { count: number; children?: Node }) => [count, children]

    const element = h(
      "input",
      {
        ref(element) {
          expectTypeOf(element).toEqualTypeOf<HTMLInputElement | null>()
        },
      },
      "first",
      2,
    )
    const component = h(Content, { count: 1 }, "second", h("span"))

    expectTypeOf(element.kind).toEqualTypeOf<"native">()
    expectTypeOf(component.kind).toEqualTypeOf<"component">()

    h(
      Content,
      {
        // @ts-expect-error component props retain their declared value types
        count: "one",
      },
      "child",
    )
    h(
      Content,
      // @ts-expect-error required component props cannot be omitted
      {},
      "child",
    )
    h(
      // @ts-expect-error separate children must be renderable values
      "div",
      null,
      {
        invalid: true,
      },
    )
    h(
      Content,
      {
        count: 1,
      },
      {
        // @ts-expect-error component children must also be renderable values
        invalid: true,
      },
    )
  })
})
