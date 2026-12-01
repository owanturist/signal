import { mount } from "@owanturist/signal-dom"

it("renders content and clears it on unmount", () => {
  const fragment = document.createDocumentFragment()

  const root = mount(<span>fragment</span>, fragment)

  expect(fragment.textContent).toBe("fragment")

  root.unmount()

  expect(fragment.childNodes).toHaveLength(0)
})
