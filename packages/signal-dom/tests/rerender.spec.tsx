import { mount, rerender } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render, text } from "./helpers"
import { RERENDER_UNMOUNTED_ROOT_ERROR } from "./fixtures/errors"

describe("update", () => {
  it("updates output in place", () => {
    const { root } = render(<p>before</p>)
    const paragraph = screen.getByRole("paragraph")

    expect(paragraph).toHaveTextContent("before")

    rerender(root, <p>after</p>)

    expect(screen.getByRole("paragraph")).toBe(paragraph)
    expect(paragraph).toHaveTextContent("after")
  })
})

describe("headless", () => {
  it("updates snapshot output", () => {
    const root = mount(<p>before</p>)

    expect(text(root)).toBe("before")

    rerender(root, <p>after</p>)

    expect(text(root)).toBe("after")
    root.unmount()
  })
})

describe("relocated-fragment", () => {
  it("keeps relocated output in place when it becomes empty and returns", () => {
    const fragment = document.createDocumentFragment()
    const container = document.createElement("main")
    const root = mount(<span>before</span>, fragment)
    container.append(fragment, "sibling")

    expect(container).toHaveTextContent("beforesibling")

    rerender(root, null)

    expect(container).toHaveTextContent("sibling")

    rerender(root, <span>after</span>)

    expect(container).toHaveTextContent("aftersibling")
    root.unmount()
  })
})

describe("unmounted-root", () => {
  it("rejects updates after unmount", () => {
    const root = mount(null)
    root.unmount()

    expect(() => rerender(root, null)).toThrow(RERENDER_UNMOUNTED_ROOT_ERROR)
  })
})
