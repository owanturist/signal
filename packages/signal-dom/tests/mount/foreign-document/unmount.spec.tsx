import { mount } from "@owanturist/signal-dom"

it("removes mounted content from the target document", () => {
  const otherDocument = document.implementation.createHTMLDocument()
  const container = otherDocument.createElement("main")

  const root = mount(<div>other</div>, container)

  expect(container.textContent).toBe("other")

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})
