import { mount } from "@owanturist/signal-dom"

it("renders content into the fragment", () => {
  const fragment = document.createDocumentFragment()

  const root = mount(<span>fragment</span>, fragment)

  expect(fragment.textContent).toBe("fragment")

  root.unmount()
})
