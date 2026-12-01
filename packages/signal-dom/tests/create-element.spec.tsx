// @vitest-environment node

import { button, createElement, div, h, mount, snapshot, span } from "@owanturist/signal-dom"

describe("construction", () => {
  it("exports the same node factory as h", () => {
    expect(createElement).toBe(h)
  })

  it.each([
    { tag: "div", create: div },
    { tag: "span", create: span },
    { tag: "button", create: button },
  ])("creates a $tag description without props or children", ({ tag, create }) => {
    expect(create()).toStrictEqual({
      kind: "host",
      tag,
      key: undefined,
      props: {},
      children: [],
    })
  })
})

describe("children", () => {
  it.each([
    { tag: "div", create: div },
    { tag: "span", create: span },
    { tag: "button", create: button },
  ])("passes $tag props and explicit children to h", ({ tag, create }) => {
    const root = mount(create({ title: "label", children: "previous" }, ["next", 2]))

    expect(snapshot(root)).toStrictEqual({
      tag,
      props: { title: "label" },
      children: ["next", "2"],
    })

    root.unmount()
  })
})

describe("public-types", () => {
  it("infers the native element type for each factory ref", () => {
    const element = div({
      ref(element) {
        expectTypeOf(element).toEqualTypeOf<HTMLDivElement | null>()
      },
    })
    const label = span({
      ref(element) {
        expectTypeOf(element).toEqualTypeOf<HTMLSpanElement | null>()
      },
    })
    const action = button({
      ref(element) {
        expectTypeOf(element).toEqualTypeOf<HTMLButtonElement | null>()
      },
    })

    expectTypeOf(element.kind).toEqualTypeOf<"host">()
    expectTypeOf(label.kind).toEqualTypeOf<"host">()
    expectTypeOf(action.kind).toEqualTypeOf<"host">()
  })
})
