import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"
import { within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

describe("initial", () => {
  it("renders content into the shadow root", () => {
    const host = document.createElement("div")
    const shadow = host.attachShadow({ mode: "open" })

    const root = mount(<div>shadow</div>, shadow)

    expect(shadow).toHaveTextContent("shadow")

    root.unmount()
  })
})

describe("unmount", () => {
  it("removes mounted content from the shadow root", () => {
    const host = document.createElement("div")
    const shadow = host.attachShadow({ mode: "open" })

    const root = mount(<div>shadow</div>, shadow)

    expect(shadow).toHaveTextContent("shadow")

    root.unmount()

    expect(shadow.childNodes).toHaveLength(0)
  })
})

describe("update", () => {
  it("creates reactive SVG nodes and delivers native refs and events in the target", async () => {
    const log: Array<unknown> = []

    const user = userEvent.setup()
    const host = document.createElement("div")
    const target = host.attachShadow({ mode: "open" })
    const queries = within(target as unknown as HTMLElement)
    const owner = document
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

    expect(queries.getByRole("button", { name: "activate" }).ownerDocument).toBe(owner)
    expect(log).toStrictEqual([])

    await user.click(queries.getByRole("button", { name: "activate" }))

    expect(log).toStrictEqual(["click"])

    await act(root, () => active.write(true))

    const element = queries.getByRole("img", { name: "Shape" })

    expect(element.ownerDocument).toBe(owner)
    expect(element.namespaceURI).toBe("http://www.w3.org/2000/svg")
    expect(log).toStrictEqual(["click", element])

    root.unmount()

    expect(log).toStrictEqual(["click", element, null])
  })
})

describe("errors", () => {
  it("cleans a failed mount without altering its surrounding host", () => {
    const host = document.createElement("div")
    const target = host.attachShadow({ mode: "open" })
    const queries = within(target as unknown as HTMLElement)
    const owner = document
    const failure = new Error("mount failed")
    const sibling = owner.createElement("span")
    sibling.textContent = "outside"
    host.append(sibling)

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
    expect(sibling).toHaveTextContent("outside")
    expect(sibling.parentNode).toBe(host)
    expect(queries.queryByText("speculative")).toBeNull()
  })
})
