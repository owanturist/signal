import { type ReadableSignal, Signal } from "@owanturist/signal"
import { type Node, act, mount, snapshot, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("initial", () => {
  it.each([
    { value: null, expected: "" },
    { value: undefined, expected: "" },
    { value: false, expected: "" },
    { value: true, expected: "" },
    { value: "", expected: "" },
    { value: 0, expected: "0" },
    { value: 42, expected: "42" },
    { value: "ready", expected: "ready" },
  ])("renders $value without a component read", ({ value, expected }) => {
    const source = Signal(value)

    render(<output aria-label="Value">{source}</output>)

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent(expected)
  })
})

describe("update", () => {
  it("updates the retained text node without rendering the parent", async () => {
    const log: Array<string> = []

    const source = Signal(0)

    const Sibling = () => {
      log.push("sibling")

      return <p>unchanged</p>
    }

    const App = () => {
      log.push("parent")

      return (
        <section aria-label="Preview">
          <output aria-label="Value">{source}</output>
          <Sibling />
        </section>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("0")
    expect(log).toStrictEqual(["parent", "sibling"])

    const element = screen.getByRole("status", { name: "Value" })
    const text = element.firstChild
    const sibling = screen.getByText("unchanged")

    await act(() => {
      source.write(1)
      source.write(2)
      source.write(3)
    })

    expect(screen.getByRole("status", { name: "Value" })).toBe(element)
    expect(element).toHaveTextContent("3")
    expect(element.firstChild).toBe(text)
    expect(screen.getByText("unchanged")).toBe(sibling)
    expect(log).toStrictEqual(["parent", "sibling"])
  })
})

describe("replacement", () => {
  it("replaces signal children before pending writes and disconnects removed children", async () => {
    const log: Array<string> = []

    const first = Signal("first")
    const second = Signal("second")
    const firstChild: ReadableSignal<string> = {
      read(monitor) {
        log.push("first")

        return first.read(monitor)
      },
    }
    const secondChild: ReadableSignal<string> = {
      read(monitor) {
        log.push("second")

        return second.read(monitor)
      },
    }
    const selected = Signal<Node>()

    selected.write(firstChild)

    const App = () => {
      log.push("render")

      return <output aria-label="Value">{use(selected)}</output>
    }

    const { act } = render(<App />)

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
    expect(log).toStrictEqual(["render", "first"])

    await act(() => {
      first.write("stale")
      selected.write(secondChild)
      second.write("updated")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("updated")
    expect(log).toStrictEqual(["render", "first", "render", "second"])

    await act(() => {
      first.write("ignored")
      second.write("latest")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("latest")
    expect(log).toStrictEqual(["render", "first", "render", "second", "second"])

    await act(() => {
      second.write("stale")
      selected.write("plain")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("plain")
    expect(log).toStrictEqual(["render", "first", "render", "second", "second", "render"])

    await act(() => {
      second.write("ignored")
      selected.write(firstChild)
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("ignored")
    expect(log).toStrictEqual([
      "render",
      "first",
      "render",
      "second",
      "second",
      "render",
      "render",
      "first",
    ])
  })
})

describe("unmount", () => {
  it("discards queued and future reads after unmount", async () => {
    const log: Array<string> = []

    const value = Signal("first")
    const source: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")

        return value.read(monitor)
      },
    }

    const { act, unmount } = render(<output aria-label="Value">{source}</output>)

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
    expect(log).toStrictEqual(["read"])

    await act(() => {
      value.write("pending")
      unmount()
    })

    expect(screen.queryByRole("status", { name: "Value" })).not.toBeInTheDocument()
    expect(log).toStrictEqual(["read"])

    await act(() => {
      value.write("after unmount")
    })

    expect(log).toStrictEqual(["read"])
  })
})

describe("roots-and-headless", () => {
  it("settles each root independently", async () => {
    const source = Signal("first")

    const first = render(<output aria-label="First">{source}</output>)
    const second = render(<output aria-label="Second">{source}</output>)

    expect(screen.getByRole("status", { name: "First" })).toHaveTextContent("first")
    expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("first")

    const firstUpdate = first.act(() => {
      source.write("second")
    })

    expect(screen.getByRole("status", { name: "First" })).toHaveTextContent("second")
    expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("first")

    await Promise.all([firstUpdate, second.act()])

    expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("second")

    first.unmount()

    await second.act(() => {
      source.write("third")
    })

    expect(screen.queryByRole("status", { name: "First" })).not.toBeInTheDocument()
    expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("third")
  })

  it("updates headless snapshots", async () => {
    const source = Signal("first")

    const root = mount(source)

    expect(snapshot(root)).toBe("first")

    await act(root, () => {
      source.write("second")
    })

    expect(snapshot(root)).toBe("second")

    root.unmount()
  })
})
