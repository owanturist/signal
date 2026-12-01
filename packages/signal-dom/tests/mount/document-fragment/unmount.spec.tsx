import { mount } from "@owanturist/signal-dom"

it("removes mounted content from the fragment", () => {
  const fragment = document.createDocumentFragment()

  const root = mount(<span>fragment</span>, fragment)

  expect(fragment.textContent).toBe("fragment")

  root.unmount()

  expect(fragment.childNodes).toHaveLength(0)
})

it("removes mounted content after the fragment is inserted into an element", () => {
  const container = document.createElement("main")
  const fragment = document.createDocumentFragment()

  const root = mount(<span>fragment</span>, fragment)

  expect(fragment.textContent).toBe("fragment")

  container.append(fragment)

  expect(container.textContent).toBe("fragment")

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})
