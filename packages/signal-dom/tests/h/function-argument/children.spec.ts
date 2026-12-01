// @vitest-environment node

import { h, mount, snapshot } from "@owanturist/signal-dom"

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
