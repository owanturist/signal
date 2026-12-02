import {
  type ComponentElement,
  type Element,
  type NativeElement,
  button,
  createElement,
  div,
  h,
  mount,
  snapshot,
  span,
} from "@owanturist/signal-dom"

// @vitest-environment node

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
      kind: "native",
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
  it("returns native or component descriptions with a shared JSX element type", () => {
    const App = () => <div />

    expectTypeOf(createElement("div")).toEqualTypeOf<NativeElement>()
    expectTypeOf(createElement(App)).toEqualTypeOf<ComponentElement>()
    expectTypeOf(<div />).toEqualTypeOf<Element>()
    expectTypeOf(<App />).toEqualTypeOf<Element>()
    expectTypeOf<Element>().toEqualTypeOf<NativeElement | ComponentElement>()
  })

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

    expectTypeOf(element.kind).toEqualTypeOf<"native">()
    expectTypeOf(label.kind).toEqualTypeOf<"native">()
    expectTypeOf(action.kind).toEqualTypeOf<"native">()
  })
})
