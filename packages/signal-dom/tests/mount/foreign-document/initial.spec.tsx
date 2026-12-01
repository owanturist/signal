import { mount } from "@owanturist/signal-dom"

it("creates nodes in the target document and clears them on unmount", () => {
  const otherDocument = document.implementation.createHTMLDocument()
  const container = otherDocument.createElement("main")

  const root = mount(<div>other</div>, container)

  expect(container.textContent).toBe("other")
  expect(container.firstChild?.ownerDocument).toBe(otherDocument)

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})
