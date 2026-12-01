// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, h, mount, snapshot, use, useRef } from "@owanturist/signal-dom"

it("defers the body and hooks until mounting", () => {
  const log: Array<string> = []

  const label = Signal("first")

  const App = ({ prefix }: { prefix: string }) => {
    log.push("render")

    const suffix = useRef("!")

    return h("span", {}, [prefix, use(label), suffix])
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
