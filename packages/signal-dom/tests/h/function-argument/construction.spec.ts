// @vitest-environment node

import { h, mount, snapshot, useRef } from "@owanturist/signal-dom"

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
