import { type Child, h, mount, snapshot, useRef } from "@owanturist/signal-dom"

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

    const Card = ({ title, children }: { title: string; children: ReadonlyArray<Child> }) => (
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
      [{ title: string; children: ReadonlyArray<Child> }]
    >()
  })
})
