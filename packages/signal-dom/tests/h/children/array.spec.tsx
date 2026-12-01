import { snapshot } from "@owanturist/signal-dom"

import { render } from "../../helpers"

describe("initial", () => {
  it("flattens nested arrays in the DOM and snapshots", () => {
    const { container, root, unmount } = render(
      <div>{["a", [<span>b</span>, null, false, true, undefined, 2]]}</div>,
    )

    expect(container.textContent).toBe("ab2")
    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: {},
      children: ["a", { tag: "span", props: {}, children: ["b"] }, "2"],
    })

    unmount()
  })
})
