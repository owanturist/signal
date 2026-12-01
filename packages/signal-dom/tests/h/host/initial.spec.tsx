import { snapshot } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("renders elements and escaped text while retaining snapshots", () => {
  const { container, root, unmount } = render(
    <div id="app">
      {"<hello>"}
      <span>world</span>
      {null}
      {false}
      {true}
      {undefined}
      {1}
    </div>,
  )

  expect(container.innerHTML).toBe('<div id="app">&lt;hello&gt;<span>world</span>1</div>')
  expect(snapshot(root)).toStrictEqual({
    tag: "div",
    props: { id: "app" },
    children: ["<hello>", { tag: "span", props: {}, children: ["world"] }, "1"],
  })

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(snapshot(root)).toBeNull()
})
