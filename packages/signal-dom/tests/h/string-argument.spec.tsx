// @vitest-environment node

import { h, keyed, mount, snapshot } from "@owanturist/signal-dom"

describe("construction", () => {
  it("renders element nodes and text, skipping null and booleans", () => {
    const App = () => (
      <div id="app">
        hello <span>world</span>
        {null}
        {false}
        {undefined}
        {1}
      </div>
    )

    const root = mount(<App />)

    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: { id: "app" },
      children: ["hello ", { tag: "span", props: {}, children: ["world"] }, "1"],
    })
  })
})

describe("children", () => {
  it("preserves props.children when applying a key", () => {
    const node = keyed("label", () => h("label", { for: "name", children: "Name" }))

    const root = mount(node)

    expect(snapshot(root)).toStrictEqual({
      tag: "label",
      props: { for: "name" },
      children: ["Name"],
    })

    root.unmount()
  })
})
