// @vitest-environment node

import { type Child, h, mount, snapshot } from "@owanturist/signal-dom"

describe("construction", () => {
  it.each([
    { label: "absent", node: h("div") },
    { label: "null", node: h("div", null) },
  ])("accepts $label props without children", ({ node }) => {
    const root = mount(node)

    expect(snapshot(root)).toStrictEqual({ tag: "div", props: {}, children: [] })

    root.unmount()
  })

  it("passes separate children to hosts and components in order", () => {
    const log: Array<Child> = []

    const Content = ({ children }: { children?: Child }) => {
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
  it("lets explicit undefined replace props.children for hosts and components", () => {
    const log: Array<Child> = []

    const Content = ({ children }: { children?: Child }) => {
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
    const Content = ({ count, children }: { count: number; children?: Child }) => [count, children]

    const host = h(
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

    expectTypeOf(host.kind).toEqualTypeOf<"host">()
    expectTypeOf(component.kind).toEqualTypeOf<"component">()

    // @ts-expect-error component props retain their declared value types
    h(Content, { count: "one" }, "child")
    // @ts-expect-error required component props cannot be omitted
    h(Content, {}, "child")
    // @ts-expect-error separate children must be renderable values
    h("div", null, { invalid: true })
    // @ts-expect-error component children must also be renderable values
    h(Content, { count: 1 }, { invalid: true })
  })
})
