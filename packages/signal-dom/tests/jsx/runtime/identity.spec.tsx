// @vitest-environment node

import { keyed, mount, snapshot } from "@owanturist/signal-dom"

it("keys JSX nodes without passing identity through component or host props", () => {
  const log: Array<{ label: string }> = []

  const Item = (props: { label: string }) => {
    log.push(props)

    return keyed("host", () => <span>{props.label}</span>)
  }

  const node = keyed("component", () => <Item label="item" />)

  expect(node.key).toBe("component")
  expect(log).toStrictEqual([])

  const root = mount(node)

  expect(snapshot(root)).toStrictEqual({ tag: "span", props: {}, children: ["item"] })
  expect(log).toStrictEqual([{ label: "item" }])

  root.unmount()
})
