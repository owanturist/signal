// @vitest-environment happy-dom

import { type ReadableSignal, Signal } from "@owanturist/signal"
import {
  type Child,
  act,
  keyed,
  mount,
  snapshot,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "./helpers"

it.each([
  { value: null, expected: "" },
  { value: undefined, expected: "" },
  { value: false, expected: "" },
  { value: true, expected: "" },
  { value: "", expected: "" },
  { value: 0, expected: "0" },
  { value: 42, expected: "42" },
  { value: "ready", expected: "ready" },
])("renders a signal containing $value", ({ value, expected }) => {
  const source = Signal<Child>(value)

  render(<output aria-label="Value">{source}</output>)

  expect(screen.getByRole("status", { name: "Value" }).textContent).toBe(expected)
})

it("updates only the signal child and retains its text node", () => {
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

  act(() => {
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

it("batches custom readable children into the root's microtask", async () => {
  const log: Array<string> = []

  const value = Signal("first")
  const source: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return value.read(monitor)
    },
  }

  const { container } = render(source)

  expect(container).toHaveTextContent("first")
  expect(log).toStrictEqual(["read"])

  value.write("second")
  value.write("third")
  value.write("fourth")

  expect(container).toHaveTextContent("first")
  expect(log).toStrictEqual(["read"])

  await Promise.resolve()

  expect(container).toHaveTextContent("fourth")
  expect(log).toStrictEqual(["read", "read"])
})

it("keeps an empty signal region between its siblings as its output changes shape", () => {
  const source = Signal<Child>(null)

  const { act } = render(
    <section aria-label="Preview">
      <span>before|</span>
      {source}
      <span>|after</span>
    </section>,
  )

  expect(screen.getByRole("region", { name: "Preview" }).textContent).toBe("before||after")

  const before = screen.getByText("before|")
  const after = screen.getByText("|after")

  act(() => {
    source.write(["a", [<strong>b</strong>, null, 2]])
  })

  expect(screen.getByRole("region", { name: "Preview" }).textContent).toBe("before|ab2|after")

  act(() => {
    source.write(false)
  })

  expect(screen.getByRole("region", { name: "Preview" }).textContent).toBe("before||after")
  expect(screen.queryByText("b")).not.toBeInTheDocument()

  act(() => {
    source.write(<em>again</em>)
  })

  expect(screen.getByRole("region", { name: "Preview" }).textContent).toBe("before|again|after")
  expect(screen.getByText("before|")).toBe(before)
  expect(screen.getByText("|after")).toBe(after)
})

it("replaces signal children before pending writes and disconnects removed children", () => {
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
  const selected = Signal<Child>()

  selected.write(firstChild)

  const App = () => {
    log.push("render")

    return <output aria-label="Value">{use(selected)}</output>
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
  expect(log).toStrictEqual(["render", "first"])

  act(() => {
    first.write("stale")
    selected.write(secondChild)
    second.write("updated")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("updated")
  expect(log).toStrictEqual(["render", "first", "render", "second"])

  act(() => {
    first.write("ignored")
    second.write("latest")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("latest")
  expect(log).toStrictEqual(["render", "first", "render", "second", "second"])

  act(() => {
    second.write("stale")
    selected.write("plain")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("plain")
  expect(log).toStrictEqual(["render", "first", "render", "second", "second", "render"])

  act(() => {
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

  act(() => {
    first.write("pending")
    unmount()
  })

  expect(screen.queryByRole("status", { name: "Value" })).not.toBeInTheDocument()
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

  act(() => {
    first.write("after unmount")
  })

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

it("follows nested signals and replaces the inner subscription", () => {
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
  const source = Signal<Child>()

  source.write(firstChild)

  const { act } = render(<output aria-label="Value">{source}</output>)

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
  expect(log).toStrictEqual(["first"])

  act(() => {
    first.write("updated")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("updated")
  expect(log).toStrictEqual(["first", "first"])

  act(() => {
    source.write(secondChild)
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
  expect(log).toStrictEqual(["first", "first", "second"])

  act(() => {
    first.write("stale")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
  expect(log).toStrictEqual(["first", "first", "second"])

  act(() => {
    second.write("latest")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("latest")
  expect(log).toStrictEqual(["first", "first", "second", "second"])
})

it("updates a signal returned directly by a component without re-rendering it", () => {
  const log: Array<string> = []

  const source = Signal("first")

  const Content = () => {
    log.push("render")

    return source
  }

  const { act } = render(
    <output aria-label="Value">
      <Content />
    </output>,
  )

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
  expect(log).toStrictEqual(["render"])

  act(() => {
    source.write("second")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
  expect(log).toStrictEqual(["render"])
})

it("tracks repeated occurrences of the same signal independently", () => {
  const source = Signal("first")
  const visible = Signal(true)

  const App = () => (
    <output aria-label="Value">
      {use(visible) && source}|{source}
    </output>
  )

  const { act } = render(<App />)

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first|first")

  act(() => {
    source.write("second")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second|second")

  act(() => {
    visible.write(false)
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("|second")

  act(() => {
    source.write("third")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("|third")
})

it("keeps shared signal children in separate roots independent", () => {
  const source = Signal("first")

  const first = render(<output aria-label="First">{source}</output>)
  const second = render(<output aria-label="Second">{source}</output>)

  expect(screen.getByRole("status", { name: "First" })).toHaveTextContent("first")
  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("first")

  first.act(() => {
    source.write("second")
  })

  expect(screen.getByRole("status", { name: "First" })).toHaveTextContent("second")
  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("first")

  second.act(() => undefined)

  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("second")

  first.unmount()

  second.act(() => {
    source.write("third")
  })

  expect(screen.queryByRole("status", { name: "First" })).not.toBeInTheDocument()
  expect(screen.getByRole("status", { name: "Second" })).toHaveTextContent("third")
})

it("preserves keyed component lifecycles when a signal reorders its children", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()

  const Counter = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{count}
      </button>
    )
  }

  const first = keyed("first", () => <Counter label="first" />)
  const second = keyed("second", () => <Counter label="second" />)
  const source = Signal<Child>([first, second])

  const { act, unmount } = render(source)

  expect(screen.getAllByRole("button").map((button) => button.textContent)).toStrictEqual([
    "first:0",
    "second:0",
  ])
  expect(log).toStrictEqual(["start:first", "start:second"])

  const button = screen.getByRole("button", { name: "first:0" })

  await user.click(button)

  expect(screen.getByRole("button", { name: "first:1" })).toBe(button)

  act(() => {
    source.write([second, first])
  })

  expect(screen.getAllByRole("button").map((button) => button.textContent)).toStrictEqual([
    "second:0",
    "first:1",
  ])
  expect(screen.getByRole("button", { name: "first:1" })).toBe(button)
  expect(log).toStrictEqual(["start:first", "start:second"])

  act(() => {
    source.write([second])
  })

  expect(screen.queryByRole("button", { name: "first:1" })).not.toBeInTheDocument()
  expect(log).toStrictEqual(["start:first", "start:second", "stop:first"])

  unmount()

  expect(log).toStrictEqual(["start:first", "start:second", "stop:first", "stop:second"])
})

it("updates signal children in headless snapshots", () => {
  const source = Signal("first")

  const root = mount(source)

  expect(snapshot(root)).toBe("first")

  act(root, () => {
    source.write("second")
  })

  expect(snapshot(root)).toBe("second")

  root.unmount()
})
