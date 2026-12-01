import { mount } from "@owanturist/signal-dom"

it("renders content and clears it on unmount", () => {
  const host = document.createElement("div")
  const shadow = host.attachShadow({ mode: "open" })

  const root = mount(<div>shadow</div>, shadow)

  expect(shadow.textContent).toBe("shadow")

  root.unmount()

  expect(shadow.childNodes).toHaveLength(0)
})
