import { Signal } from "@owanturist/signal"
import { h, keyed, snapshot, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../helpers"

describe("initial", () => {
  it("renders escaped text and ignored children consistently with the snapshot", () => {
    const { container, root, unmount } = render(
      <div id="app">
        {"<hello>"}
        <span>world</span>
        {null}
        {false}
        {true}
        {undefined}
        {1}
      </div>,
    )

    expect(container.innerHTML).toBe('<div id="app">&lt;hello&gt;<span>world</span>1</div>')
    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: { id: "app" },
      children: ["<hello>", { tag: "span", props: {}, children: ["world"] }, "1"],
    })

    unmount()
  })
})

describe("same-identity", () => {
  it("retains elements and text nodes when text and props change", async () => {
    const count = Signal(0)

    const App = () => <div title={String(use(count))}>count:{use(count)}</div>

    const { act, container, unmount } = render(<App />)

    expect(container).toHaveTextContent("count:0")
    expect(screen.getByText("count:0").title).toBe("0")

    const element = screen.getByText("count:0")
    const label = element?.firstChild
    const value = element?.lastChild

    await act(() => {
      count.write(2)
    })

    expect(container).toHaveTextContent("count:2")
    expect(screen.getByText("count:2")).toBe(element)
    expect(element?.firstChild).toBe(label)
    expect(element?.lastChild).toBe(value)
    expect(element?.title).toBe("2")

    unmount()
  })

  it.for([
    { name: "no key", key: undefined },
    { name: "the same key", key: "shared" },
  ])("retains the element across branches with $name", async ({ key }) => {
    const active = Signal(true)

    const App = () => {
      if (use(active)) {
        return key === undefined ? <div>active</div> : keyed(key, () => <div>active</div>)
      }

      return key === undefined ? <div>inactive</div> : keyed(key, () => <div>inactive</div>)
    }

    const { act, container, unmount } = render(<App />)

    expect(container).toHaveTextContent("active")

    const element = screen.getByText("active")

    expect(element).not.toBeNull()

    await act(() => {
      active.write(false)
    })

    expect(container).toHaveTextContent("inactive")
    expect(screen.getByText("inactive")).toBe(element)

    await act(() => {
      active.write(true)
    })

    expect(container).toHaveTextContent("active")
    expect(screen.getByText("active")).toBe(element)

    unmount()
  })
})

describe("changed-identity", () => {
  it("replaces the element across branches with different keys", async () => {
    const active = Signal(true)

    const App = () => {
      if (use(active)) {
        return keyed("active", () => <div>active</div>)
      }

      return keyed("inactive", () => <div>inactive</div>)
    }

    const { act, container, unmount } = render(<App />)

    expect(container).toHaveTextContent("active")

    const first = screen.getByText("active")

    expect(first).not.toBeNull()

    await act(() => {
      active.write(false)
    })

    expect(container).toHaveTextContent("inactive")

    const second = screen.getByText("inactive")

    expect(second).not.toBeNull()
    expect(second).not.toBe(first)
    expect(first?.parentNode).toBeNull()

    await act(() => {
      active.write(true)
    })

    expect(container).toHaveTextContent("active")
    expect(screen.getByText("active")).not.toBe(first)
    expect(screen.getByText("active")).not.toBe(second)
    expect(second?.parentNode).toBeNull()

    unmount()
  })

  it("replaces the element when its tag or key changes", async () => {
    const tag = Signal<"div" | "span">("div")
    const identity = Signal("first")

    const App = () => keyed(use(identity), () => h(use(tag), {}, ["content"]))

    const { act, unmount } = render(<App />)

    expect(screen.getByText("content")).toHaveTextContent("content")

    const first = screen.getByText("content")

    expect(first.tagName).toBe("DIV")

    await act(() => {
      tag.write("span")
    })

    expect(screen.getByText("content").tagName).toBe("SPAN")
    expect(screen.getByText("content")).toHaveTextContent("content")
    expect(first?.parentNode).toBeNull()

    const second = screen.getByText("content")

    await act(() => {
      identity.write("second")
    })

    expect(screen.getByText("content")).toHaveTextContent("content")
    expect(screen.getByText("content")).not.toBe(second)
    expect(second?.parentNode).toBeNull()

    unmount()
  })
})

describe("reorder", () => {
  it("retains keyed elements and working listeners through insertion and reorder", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const items = Signal(["a", "b"])

    const App = () => (
      <div>
        {use(items).map((item) =>
          keyed(item, () => (
            <button type="button" onClick={() => log.push(item)}>
              {item}
            </button>
          )),
        )}
      </div>
    )

    const { act, container, unmount } = render(<App />)

    expect(container).toHaveTextContent("ab")
    expect(log).toStrictEqual([])

    const first = screen.getByRole("button", { name: "a" })
    const second = screen.getByRole("button", { name: "b" })

    await user.click(second)

    expect(log).toStrictEqual(["b"])

    await act(() => {
      items.write(["b", "c", "a"])
    })

    expect(container).toHaveTextContent("bca")
    expect(screen.getAllByRole("button")[0]).toBe(second)
    expect(screen.getAllByRole("button")[2]).toBe(first)

    await user.click(first)

    expect(log).toStrictEqual(["b", "a"])

    unmount()
  })
})
