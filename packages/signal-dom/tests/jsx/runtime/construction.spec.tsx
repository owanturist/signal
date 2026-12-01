// @vitest-environment node

import { Fragment, mount, snapshot } from "@owanturist/signal-dom"
import { jsxDEV } from "@owanturist/signal-dom/jsx-dev-runtime"
import { jsx, jsxs } from "@owanturist/signal-dom/jsx-runtime"

it("renders fragments through both runtime entry points", () => {
  const root = mount(
    jsxs(Fragment, {
      children: [
        jsx("span", { children: "one" }),
        jsxDEV("span", { children: "two" }, undefined, false, {}, undefined),
      ],
    }),
  )

  expect(snapshot(root)).toStrictEqual([
    { tag: "span", props: {}, children: ["one"] },
    { tag: "span", props: {}, children: ["two"] },
  ])

  root.unmount()
})

it("preserves spread props and multiple JSX children", () => {
  const props = { class: "field" }
  const node = (
    <div {...props}>
      <span>one</span>
      <span>two</span>
    </div>
  )

  expect(node).toMatchObject({
    kind: "host",
    key: undefined,
    props: { class: "field" },
    children: [
      { kind: "host", tag: "span", children: ["one"] },
      { kind: "host", tag: "span", children: ["two"] },
    ],
  })
  expect(node).not.toHaveProperty("props.key")
  expect(node).not.toHaveProperty("props.children")
})
