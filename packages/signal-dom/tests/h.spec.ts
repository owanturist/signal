import { Signal } from "@owanturist/signal"
import { act, h, keyed, mount, read, snapshot, useRef } from "@owanturist/signal-dom"

it("creates component nodes from functions without calling them", () => {
  const log: Array<string> = []

  const label = Signal("first")

  const App = ({ prefix }: { prefix: string }) => {
    log.push("render")

    const suffix = useRef("!")

    return h("span", {}, [prefix, read(label), suffix])
  }

  const node = h(App, { prefix: "hello " })

  expect(node.kind).toBe("component")
  expect(node.type).toBe(App)
  expect(log).toStrictEqual([])

  const root = mount(node)

  expect(snapshot(root)).toStrictEqual({
    tag: "span",
    props: {},
    children: ["hello ", "first", "!"],
  })
  expect(log).toStrictEqual(["render"])

  act(root, () => {
    label.write("second")
  })

  expect(snapshot(root)).toStrictEqual({
    tag: "span",
    props: {},
    children: ["hello ", "second", "!"],
  })
  expect(log).toStrictEqual(["render", "render"])

  root.unmount()
})

it("passes explicit children through component props", () => {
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

it("extracts host children from props when the node is keyed", () => {
  const node = keyed("label", () => h("label", { for: "name", children: "Name" }))

  const root = mount(node)

  expect(snapshot(root)).toStrictEqual({
    tag: "label",
    props: { for: "name" },
    children: ["Name"],
  })
  expect(node.key).toBe("label")

  root.unmount()
})
