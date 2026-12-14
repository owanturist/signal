import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

describe("initial", () => {
  it("renders content into the fragment", () => {
    const fragment = document.createDocumentFragment()

    const root = mount(<span>fragment</span>, fragment)

    expect(fragment).toHaveTextContent("fragment")

    root.unmount()
  })
})

describe("update", () => {
  it("keeps content reactive after insertion into an element", async () => {
    const container = document.createElement("main")
    const fragment = document.createDocumentFragment()
    const active = Signal(false)

    const App = () => (use(active) ? <div>visible</div> : null)

    const root = mount(<App />, fragment)

    expect(fragment).toHaveTextContent("")

    await act(root, () => {
      container.append(fragment)
      active.write(true)
    })

    expect(container).toHaveTextContent("visible")
    expect(fragment.childNodes).toHaveLength(0)

    await act(root, () => {
      active.write(false)
    })

    expect(container).toHaveTextContent("")

    root.unmount()
  })
})

describe("unmount", () => {
  it("removes mounted content from the fragment", () => {
    const fragment = document.createDocumentFragment()

    const root = mount(<span>fragment</span>, fragment)

    expect(fragment).toHaveTextContent("fragment")

    root.unmount()

    expect(fragment.childNodes).toHaveLength(0)
  })

  it("removes mounted content after the fragment is inserted into an element", () => {
    const container = document.createElement("main")
    const fragment = document.createDocumentFragment()

    const root = mount(<span>fragment</span>, fragment)

    expect(fragment).toHaveTextContent("fragment")

    container.append(fragment)

    expect(container).toHaveTextContent("fragment")

    root.unmount()

    expect(container.childNodes).toHaveLength(0)
  })
})

describe("errors", () => {
  it("removes retained output after a failed update in a relocated fragment", async () => {
    const fragment = document.createDocumentFragment()
    const container = document.createElement("main")
    const broken = Signal(false)
    const failure = new Error("render failed")

    const App = () => {
      if (use(broken)) {
        throw failure
      }
      return <p>ready</p>
    }

    const root = mount(<App />, fragment)

    expect(fragment).toHaveTextContent("ready")

    container.append(fragment)

    expect(container).toHaveTextContent("ready")

    await expect(act(root, () => broken.write(true))).rejects.toThrow(failure)

    root.unmount()

    expect(container.childNodes).toHaveLength(0)
    expect(fragment.childNodes).toHaveLength(0)
  })
})
