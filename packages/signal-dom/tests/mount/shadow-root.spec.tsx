import { mount } from "@owanturist/signal-dom"

describe("initial", () => {
  it("renders content into the shadow root", () => {
    const host = document.createElement("div")
    const shadow = host.attachShadow({ mode: "open" })

    const root = mount(<div>shadow</div>, shadow)

    expect(shadow.textContent).toBe("shadow")

    root.unmount()
  })
})

describe("unmount", () => {
  it("removes mounted content from the shadow root", () => {
    const host = document.createElement("div")
    const shadow = host.attachShadow({ mode: "open" })

    const root = mount(<div>shadow</div>, shadow)

    expect(shadow.textContent).toBe("shadow")

    root.unmount()

    expect(shadow.childNodes).toHaveLength(0)
  })
})
