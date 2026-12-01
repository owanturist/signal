// @vitest-environment node

import { h, keyed, mount, snapshot } from "@owanturist/signal-dom"

it("preserves props.children when applying a key", () => {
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
