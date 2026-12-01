import { mount } from "@owanturist/signal-dom"

describe("initial", () => {
  it("creates nodes in the target document", () => {
    const otherDocument = document.implementation.createHTMLDocument()
    const container = otherDocument.createElement("main")

    const root = mount(<div>other</div>, container)

    expect(container.textContent).toBe("other")
    expect(container.firstChild?.ownerDocument).toBe(otherDocument)

    root.unmount()
  })
})

describe("unmount", () => {
  it("removes mounted content from the target document", () => {
    const otherDocument = document.implementation.createHTMLDocument()
    const container = otherDocument.createElement("main")

    const root = mount(<div>other</div>, container)

    expect(container.textContent).toBe("other")

    root.unmount()

    expect(container.childNodes).toHaveLength(0)
  })
})
