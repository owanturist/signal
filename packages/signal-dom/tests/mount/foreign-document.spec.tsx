import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"
import { within } from "@testing-library/dom"

describe("initial", () => {
  it("creates nodes in the target document", () => {
    const otherDocument = document.implementation.createHTMLDocument()
    const container = otherDocument.createElement("main")

    const root = mount(<div>other</div>, container)

    expect(within(container).getByText("other", { exact: true })).toBe(container.firstChild)
    expect(container.firstChild?.ownerDocument).toBe(otherDocument)

    root.unmount()
  })
})

describe("unmount", () => {
  it("removes mounted content from the target document", () => {
    const otherDocument = document.implementation.createHTMLDocument()
    const container = otherDocument.createElement("main")

    const root = mount(<div>other</div>, container)

    expect(within(container).getByText("other", { exact: true })).toBe(container.firstChild)

    root.unmount()

    expect(container.childNodes).toHaveLength(0)
  })
})

describe("update", () => {
  it("creates reactive SVG nodes and delivers native refs and events in the target", async () => {
    const log: Array<unknown> = []

    const owner = document.implementation.createHTMLDocument()
    const target = owner.createElement("main")
    const queries = within(target)
    const active = Signal(false)

    const App = () =>
      use(active) ? (
        <svg
          role="img"
          aria-label="Shape"
          ref={(element) => {
            log.push(element)
          }}
        >
          <circle />
        </svg>
      ) : (
        <button
          type="button"
          onClick={() => {
            log.push("click")
          }}
        >
          activate
        </button>
      )

    const root = mount(<App />, target)

    expect(queries.getByText("activate").ownerDocument).toBe(owner)
    expect(log).toStrictEqual([])

    // This document has no window, which user-event requires.
    queries.getByText("activate").click()

    expect(log).toStrictEqual(["click"])

    await act(root, () => active.write(true))

    const element = queries.getByLabelText("Shape")

    expect(element.ownerDocument).toBe(owner)
    expect(element.namespaceURI).toBe("http://www.w3.org/2000/svg")
    expect(log).toStrictEqual(["click", element])

    root.unmount()

    expect(log).toStrictEqual(["click", element, null])
  })
})

describe("errors", () => {
  it("cleans a failed mount without altering its surrounding container", () => {
    const owner = document.implementation.createHTMLDocument()
    const target = owner.createElement("main")
    const queries = within(target)
    const failure = new Error("mount failed")
    const sibling = owner.createElement("span")
    sibling.textContent = "outside"
    owner.body.append(sibling, target)

    const Broken = () => {
      throw failure
    }

    expect(() =>
      mount(
        <>
          <p>speculative</p>
          <Broken />
        </>,
        target,
      ),
    ).toThrow(failure)
    expect(target.childNodes).toHaveLength(0)
    expect(within(owner.body).getByText("outside", { exact: true })).toBe(sibling)
    expect(sibling.parentNode).toBe(owner.body)
    expect(queries.queryByText("speculative")).toBeNull()
  })
})
