// @vitest-environment node

import { mount, snapshot } from "@owanturist/signal-dom"

it("renders host nodes and text, skipping null and booleans", () => {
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
