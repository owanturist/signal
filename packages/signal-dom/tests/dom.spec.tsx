// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import {
  type Ref,
  act,
  h,
  keyed,
  mount,
  snapshot,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { fireEvent, screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "./helpers"

const ROW_LABEL = /^[ab]$/u

it("renders elements and escaped text while retaining snapshots", () => {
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

  expect(container.childNodes).toHaveLength(0)
  expect(snapshot(root)).toBeNull()
})

it("retains elements and text nodes across batched reactive updates", () => {
  const count = Signal(0)

  const App = () => <div title={String(use(count))}>count:{use(count)}</div>

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("count:0")
  expect(screen.getByText("count:0").title).toBe("0")

  const element = screen.getByText("count:0")
  const label = element?.firstChild
  const value = element?.lastChild

  act(() => {
    count.write(1)
    count.write(2)

    expect(container.textContent).toBe("count:0")
  })

  expect(container.textContent).toBe("count:2")
  expect(screen.getByText("count:2")).toBe(element)
  expect(element?.firstChild).toBe(label)
  expect(element?.lastChild).toBe(value)
  expect(element?.title).toBe("2")

  unmount()
})

it.for([
  { name: "no key", key: undefined },
  { name: "the same key", key: "shared" },
])("reuses an element across branches that return the same tag with $name", ({ key }) => {
  const active = Signal(true)

  const App = () => {
    if (use(active)) {
      return key === undefined ? <div>active</div> : keyed(key, () => <div>active</div>)
    }

    return key === undefined ? <div>inactive</div> : keyed(key, () => <div>inactive</div>)
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("active")

  const element = screen.getByText("active")

  expect(element).not.toBeNull()

  act(() => {
    active.write(false)
  })

  expect(container.textContent).toBe("inactive")
  expect(screen.getByText("inactive")).toBe(element)

  act(() => {
    active.write(true)
  })

  expect(container.textContent).toBe("active")
  expect(screen.getByText("active")).toBe(element)

  unmount()
})

it("replaces an element across branches that return the same tag with different keys", () => {
  const active = Signal(true)

  const App = () => {
    if (use(active)) {
      return keyed("active", () => <div>active</div>)
    }

    return keyed("inactive", () => <div>inactive</div>)
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("active")

  const first = screen.getByText("active")

  expect(first).not.toBeNull()

  act(() => {
    active.write(false)
  })

  expect(container.textContent).toBe("inactive")

  const second = screen.getByText("inactive")

  expect(second).not.toBeNull()
  expect(second).not.toBe(first)
  expect(first?.parentNode).toBeNull()

  act(() => {
    active.write(true)
  })

  expect(container.textContent).toBe("active")
  expect(screen.getByText("active")).not.toBe(first)
  expect(screen.getByText("active")).not.toBe(second)
  expect(second?.parentNode).toBeNull()

  unmount()
})

it("updates the DOM automatically in a microtask", async () => {
  const count = Signal(0)

  const App = () => use(count)

  const { container, unmount } = render(<App />)

  expect(container.textContent).toBe("0")

  count.write(1)

  expect(container.textContent).toBe("0")

  await Promise.resolve()

  expect(container.textContent).toBe("1")

  unmount()
})

it("moves keyed elements while preserving their state and native listeners", async () => {
  const user = userEvent.setup()
  const items = Signal(["a", "b"])

  const App = () => (
    <div>
      {use(items).map((item) =>
        keyed(item, () => {
          const count = useRef(() => Signal(0))

          return (
            <button type="button" onClick={() => count.write((value) => value + 1)}>
              {item}:{use(count)}
            </button>
          )
        }),
      )}
    </div>
  )

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("a:0b:0")

  const first = screen.getByRole("button", { name: "a:0" })
  const second = screen.getByRole("button", { name: "b:0" })

  await user.click(second)

  expect(container.textContent).toBe("a:0b:1")

  act(() => {
    items.write(["b", "c", "a"])
  })

  expect(container.textContent).toBe("b:1c:0a:0")
  expect(screen.getAllByRole("button")[0]).toBe(second)
  expect(screen.getAllByRole("button")[2]).toBe(first)

  await user.click(first)

  expect(container.textContent).toBe("b:1c:0a:1")

  act(() => {
    items.write(["a"])
  })

  expect(container.textContent).toBe("a:1")
  expect(second?.parentNode).toBeNull()

  act(() => {
    fireEvent.click(second)
  })

  expect(container.textContent).toBe("a:1")

  unmount()
})

it("moves keyed component ranges and cleans up only removed components", () => {
  const log: Array<string> = []

  const items = Signal(["a", "b"])

  const Content = ({ label }: { label: string }) => {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <span>{label}</span>
  }

  const Row = ({ label }: { label: string }) => <Content label={label} />

  const App = () => <div>{use(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("ab")
  expect(log).toStrictEqual(["start:a", "start:b"])

  const first = screen.getByText("a")
  const second = screen.getByText("b")

  act(() => {
    items.write(["b", "a"])
  })

  expect(container.textContent).toBe("ba")
  expect(screen.getAllByText(ROW_LABEL)[0]).toBe(second)
  expect(screen.getAllByText(ROW_LABEL)[1]).toBe(first)
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(() => {
    items.write(["b"])
  })

  expect(container.textContent).toBe("b")
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})

it("keeps unkeyed component state and DOM nodes at their positions", async () => {
  const user = userEvent.setup()
  const items = Signal(["a", "b"])

  const Row = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{use(count)}
      </button>
    )
  }

  const App = () => (
    <div>
      {use(items).map((item) => (
        <Row label={item} />
      ))}
    </div>
  )

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("a:0b:0")

  const first = screen.getByRole("button", { name: "a:0" })
  const second = screen.getByRole("button", { name: "b:0" })

  await user.click(first)

  expect(container.textContent).toBe("a:1b:0")

  act(() => {
    items.write(["b", "a"])
  })

  expect(container.textContent).toBe("b:1a:0")
  expect(screen.getAllByRole("button")[0]).toBe(first)
  expect(screen.getAllByRole("button")[1]).toBe(second)

  unmount()
})

it("keeps an empty component's position when it appears without a parent render", () => {
  const log: Array<string> = []

  const mode = Signal(0)

  const Middle = () => {
    const value = use(mode)

    return value === 0 ? null : value === 1 ? "middle" : <span>middle</span>
  }

  const App = () => {
    log.push("parent")

    return (
      <div>
        before
        <Middle />
        after
      </div>
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("beforeafter")
  expect(log).toStrictEqual(["parent"])

  act(() => {
    mode.write(1)
  })

  expect(container.textContent).toBe("beforemiddleafter")
  expect(screen.queryByText("middle")).toBeNull()
  expect(log).toStrictEqual(["parent"])

  act(() => {
    mode.write(2)
  })

  expect(container.textContent).toBe("beforemiddleafter")
  expect(screen.getByText("middle").textContent).toBe("middle")

  act(() => {
    mode.write(0)
  })

  expect(container.textContent).toBe("beforeafter")
  expect(screen.queryByText("middle")).toBeNull()
  expect(log).toStrictEqual(["parent"])

  unmount()
})

it("moves empty keyed components before they become visible", () => {
  const items = Signal(["a", "b"])
  const active = Signal(false)

  const Row = ({ label }: { label: string }) => (use(active) ? <span>{label}</span> : null)

  const App = () => <div>{use(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("")

  act(() => {
    items.write(["b", "a"])
  })

  expect(container.textContent).toBe("")

  act(() => {
    active.write(true)
  })

  expect(container.textContent).toBe("ba")

  unmount()
})

it("replaces an element when its tag or key changes", () => {
  const tag = Signal("div")
  const identity = Signal("first")

  const App = () => keyed(use(identity), () => h(use(tag), {}, ["content"]))

  const { act, unmount } = render(<App />)

  expect(screen.getByText("content").textContent).toBe("content")

  const first = screen.getByText("content")

  expect(first.tagName).toBe("DIV")

  act(() => {
    tag.write("span")
  })

  expect(screen.getByText("content").tagName).toBe("SPAN")
  expect(screen.getByText("content").textContent).toBe("content")
  expect(first?.parentNode).toBeNull()

  const second = screen.getByText("content")

  act(() => {
    identity.write("second")
  })

  expect(screen.getByText("content").textContent).toBe("content")
  expect(screen.getByText("content")).not.toBe(second)
  expect(second?.parentNode).toBeNull()

  unmount()
})

it("updates and removes attributes and reflected properties", () => {
  const active = Signal(true)

  const App = () => (
    <button
      type="button"
      {...(use(active)
        ? {
            id: "send",
            className: "primary",
            title: "send",
            disabled: true,
            "aria-hidden": false,
            "data-ready": true,
          }
        : { class: "secondary", "aria-hidden": true, "data-ready": false })}
    >
      send
    </button>
  )

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).outerHTML).toBe(
    '<button type="button" id="send" class="primary" title="send" disabled="" aria-hidden="false" data-ready="true">send</button>',
  )
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).disabled).toBe(true)

  const element = screen.getByRole<HTMLButtonElement>("button", { name: "send" })

  act(() => {
    active.write(false)
  })

  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true })).toBe(element)
  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true }).className).toBe(
    "secondary",
  )
  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true }).hasAttribute("id")).toBe(
    false,
  )
  expect(
    screen.getByRole<HTMLButtonElement>("button", { hidden: true }).hasAttribute("title"),
  ).toBe(false)
  expect(
    screen.getByRole<HTMLButtonElement>("button", { hidden: true }).getAttribute("aria-hidden"),
  ).toBe("true")
  expect(
    screen.getByRole<HTMLButtonElement>("button", { hidden: true }).getAttribute("data-ready"),
  ).toBe("false")
  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true }).disabled).toBe(false)

  unmount()
})

it("supports for and htmlFor while keeping custom attributes on custom elements", () => {
  const { unmount } = render(
    <div>
      <label htmlFor="name">name</label>
      <input id="name" />
      <label for="native">native</label>
      <input id="native" />
      <my-field role="group" aria-label="Custom field" data-value={0} ready={true} />
    </div>,
  )

  expect(screen.getByText<HTMLLabelElement>("name").htmlFor).toBe("name")
  expect(screen.getByText<HTMLLabelElement>("native").htmlFor).toBe("native")
  expect(screen.getByRole("group", { name: "Custom field" }).getAttribute("data-value")).toBe("0")
  expect(screen.getByRole("group", { name: "Custom field" }).hasAttribute("ready")).toBe(true)

  expect(screen.getByLabelText("name")).toHaveAttribute("id", "name")
  expect(screen.getByLabelText("native")).toHaveAttribute("id", "native")

  unmount()
})

it("updates event callbacks without replacing native listeners", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const label = Signal<string | null>("first")
  const tick = Signal(0)

  const App = () => {
    use(tick)

    const current = use(label)

    return (
      <button type="button" onClick={current === null ? undefined : () => log.push(current)}>
        click
      </button>
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([])

  const element = screen.getByRole("button", { name: "click" })
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  await user.click(element)

  expect(log).toStrictEqual(["first"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  act(() => {
    label.write("second")
    tick.write(1)
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  act(() => {
    tick.write(2)
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  act(() => {
    label.write(null)
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)

  act(() => {
    label.write("third")
  })
  await user.click(element)

  expect(log).toStrictEqual(["first", "second", "second", "third"])
  expect(addListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)
  expect(removeListener).toHaveBeenCalledOnce()

  unmount()
  fireEvent.click(element)

  expect(log).toStrictEqual(["first", "second", "second", "third"])
  expect(addListener).toHaveBeenCalledOnce()
  expect(removeListener).toHaveBeenCalledTimes(2)
  expect(removeListener).toHaveBeenLastCalledWith("click", addListener.mock.calls[0]?.[1], false)
})

it("updates capture and bubbling callbacks while preserving native event order and targets", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const label = Signal("first")

  const App = () => {
    const current = use(label)

    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents: verifies native event propagation through a parent element.
      <fieldset
        aria-label="Event boundary"
        onClickCapture={function (this: HTMLFieldSetElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
          expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
          log.push(`capture:${current}`)
        }}
        onClick={function (this: HTMLFieldSetElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
          expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
          log.push(`bubble:${current}`)
        }}
      >
        <button
          type="button"
          onClick={() => log.push("target")}
          onDoubleClick={() => log.push("double")}
        >
          click
        </button>
      </fieldset>
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([])

  const element = screen.getByRole("group", { name: "Event boundary" })
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  await user.click(screen.getByRole("button", { name: "click" }))

  expect(log).toStrictEqual(["capture:first", "target", "bubble:first"])

  await user.dblClick(screen.getByRole("button", { name: "click" }))

  expect(log).toStrictEqual([
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "double",
  ])

  act(() => {
    label.write("second")
  })
  await user.click(screen.getByRole("button", { name: "click" }))

  expect(log).toStrictEqual([
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "capture:first",
    "target",
    "bubble:first",
    "double",
    "capture:second",
    "target",
    "bubble:second",
  ])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  unmount()

  expect(removeListener).toHaveBeenCalledTimes(2)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), true)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), false)
})

it("keeps event reads untracked even when an effect dispatches the event", ({ monitor }) => {
  const log: Array<number> = []

  const source = Signal(0)
  const ref = Signal<HTMLButtonElement | null>(null)

  const App = () => {
    useEffect(() => {
      fireEvent.click(ref.read(monitor)!)
    }, [])

    return (
      <button
        type="button"
        ref={ref}
        onClick={() => {
          expect(use((current) => current)).toBe(monitor)
          log.push(use(source))
        }}
      >
        click
      </button>
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([0])

  act(() => {
    source.write(1)
  })

  expect(log).toStrictEqual([0])

  fireEvent.click(ref.read(monitor)!)

  expect(log).toStrictEqual([0, 1])

  unmount()
})

it("updates style objects, CSS text, custom properties, and removed styles", () => {
  const style = Signal<unknown>({
    width: 20,
    opacity: 0.5,
    backgroundColor: "red",
    "--color": "blue",
  })

  const App = () => <section aria-label="Preview" style={use(style)} />

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("20px")
  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")
  expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("red")
  expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
    "blue",
  )

  act(() => {
    style.write({ width: 0, "--color": "green" })
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("0px")
  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
    "green",
  )

  act(() => {
    style.write("color: purple;")
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("purple")
  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

  act(() => {
    style.write({ height: 10 })
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")
  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")

  act(() => {
    style.write(null)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.cssText).toBe("")

  unmount()
})

it("restores controlled values and checked state even when the props did not change", async () => {
  const user = userEvent.setup()
  const tick = Signal(0)

  const App = () => {
    use(tick)

    return (
      <div>
        <input aria-label="Message" value="hello" />
        <input type="checkbox" aria-label="Enabled" checked={true} />
      </div>
    )
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("hello")
  expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Enabled" }).checked).toBe(true)

  const text = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })
  const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
    name: "Enabled",
    checked: true,
  })

  expect(text).toBeInstanceOf(HTMLInputElement)
  expect(checkbox).toBeInstanceOf(HTMLInputElement)

  await user.clear(text)
  await user.type(text, "edited")
  await user.click(checkbox)

  expect(text).toHaveValue("edited")
  expect(checkbox).not.toBeChecked()

  act(() => {
    tick.write(1)
  })

  expect(text.value).toBe("hello")
  expect(checkbox.checked).toBe(true)

  unmount()
})

it("applies select values after creating and updating option children", () => {
  const value = Signal("b")

  const App = () => (
    <select aria-label="Choice" value={use(value)}>
      <option value="a">A</option>
      <option value="b">B</option>
    </select>
  )

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("b")
  expect(screen.getByRole("option", { selected: true })).toBe(
    screen.getByRole("option", { name: "B" }),
  )

  act(() => {
    value.write("a")
  })

  expect(screen.getByRole("combobox", { name: "Choice" })).toHaveValue("a")
  expect(screen.getByRole("option", { selected: true })).toBe(
    screen.getByRole("option", { name: "A" }),
  )

  unmount()
})

it("forwards a callback ref through a custom component to its HTML element", () => {
  const log: Array<HTMLInputElement | null> = []

  const ref = (element: HTMLInputElement | null) => {
    log.push(element)
  }

  const Input = ({ ref }: { ref: Ref<HTMLInputElement> }) => <input aria-label="Name" ref={ref} />

  const { unmount } = render(<Input ref={ref} />)

  const element = screen.getByRole("textbox", { name: "Name" })

  expect(log).toStrictEqual([element])

  unmount()

  expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument()
  expect(log).toStrictEqual([element, null])
})

it("forwards a signal ref through a custom component to its HTML element", ({ monitor }) => {
  const ref = Signal<HTMLInputElement | null>(null)

  const Input = ({ ref }: { ref: Ref<HTMLInputElement> }) => <input aria-label="Name" ref={ref} />

  const { unmount } = render(<Input ref={ref} />)

  expect(ref.read(monitor)).toBe(screen.getByRole("textbox", { name: "Name" }))

  unmount()

  expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument()
  expect(ref.read(monitor)).toBeNull()
})

it("publishes signal refs before effects and clears replaced and unmounted refs", ({ monitor }) => {
  const log: Array<string> = []

  const first = Signal<HTMLDivElement | null>(null)
  const second = Signal<HTMLDivElement | null>(null)
  const selected = Signal(true)

  const App = () => {
    const ref = use(selected) ? first : second

    useEffect(() => {
      log.push(ref.read(monitor)?.textContent ?? "missing")
    }, [ref])

    return <div ref={ref}>ready</div>
  }

  const { act, container, unmount } = render(<App />)
  const element = first.read(monitor)

  expect(container.textContent).toBe("ready")
  expect(element).toBe(screen.getByText("ready"))
  expect(second.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["ready"])

  act(() => {
    selected.write(false)
  })

  expect(first.read(monitor)).toBeNull()
  expect(second.read(monitor)).toBe(element)
  expect(log).toStrictEqual(["ready", "ready"])

  unmount()

  expect(second.read(monitor)).toBeNull()
  expect(container.childNodes).toHaveLength(0)
})

it("calls a stable ref with the connected element before effects and null on unmount", () => {
  const log: Array<unknown> = []

  const tick = Signal(0)
  const ref: Ref<HTMLButtonElement> = (element) => {
    log.push(element, element?.isConnected ?? false)
  }

  const App = () => {
    log.push("render")

    use(tick)

    useEffect(() => {
      log.push("effect")

      return () => {
        log.push("cleanup")
      }
    }, [])

    return (
      <button type="button" ref={ref}>
        ready
      </button>
    )
  }

  const { act, unmount } = render(<App />)

  const element = screen.getByRole("button", { name: "ready" })

  expect(log).toStrictEqual(["render", element, true, "effect"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByRole("button", { name: "ready" })).toBe(element)
  expect(log).toStrictEqual(["render", element, true, "effect", "render"])

  unmount()

  expect(log).toStrictEqual(["render", element, true, "effect", "render", null, false, "cleanup"])
})

it("clears replaced and removed callbacks while retaining the element", () => {
  const log: Array<readonly [string, HTMLParagraphElement | null]> = []

  const selected = Signal(0)
  const first = (element: HTMLParagraphElement | null) => {
    log.push(["first", element])
  }
  const second = (element: HTMLParagraphElement | null) => {
    log.push(["second", element])
  }
  const refs = [first, second, undefined] as const

  const App = () => <p ref={refs[use(selected)]}>ready</p>

  const { act, unmount } = render(<App />)

  const element = screen.getByText<HTMLParagraphElement>("ready")

  expect(log).toStrictEqual([["first", element]])

  act(() => {
    selected.write(1)
  })

  expect(screen.getByText("ready")).toBe(element)
  expect(log).toStrictEqual([
    ["first", element],
    ["first", null],
    ["second", element],
  ])

  act(() => {
    selected.write(2)
  })

  expect(screen.getByText("ready")).toBe(element)
  expect(log).toStrictEqual([
    ["first", element],
    ["first", null],
    ["second", element],
    ["second", null],
  ])

  unmount()

  expect(log).toStrictEqual([
    ["first", element],
    ["first", null],
    ["second", element],
    ["second", null],
  ])
})

it("switches between signal and callback refs", ({ monitor }) => {
  const log: Array<HTMLDivElement | null> = []

  const element = Signal<HTMLDivElement | null>(null)
  const active = Signal(true)
  const callback = (value: HTMLDivElement | null) => {
    log.push(value)
  }

  const App = () => <div ref={use(active) ? element : callback}>ready</div>

  const { act, unmount } = render(<App />)

  const node = screen.getByText("ready")

  expect(element.read(monitor)).toBe(node)
  expect(log).toStrictEqual([])

  act(() => {
    active.write(false)
  })

  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([node])

  act(() => {
    active.write(true)
  })

  expect(element.read(monitor)).toBe(node)
  expect(log).toStrictEqual([node, null])

  unmount()

  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([node, null])
})

it("infers callback ref element types for JSX and element factories", () => {
  const log: Array<Element | null> = []

  render(
    <>
      <input
        aria-label="Name"
        ref={(element) => {
          expectTypeOf(element).toEqualTypeOf<HTMLInputElement | null>()
          log.push(element)
        }}
      />
      {h(
        "button",
        {
          type: "button",
          ref(element) {
            expectTypeOf(element).toEqualTypeOf<HTMLButtonElement | null>()
            log.push(element)
          },
        },
        "action",
      )}
      <svg
        role="img"
        aria-label="Diagram"
        ref={(element) => {
          expectTypeOf(element).toEqualTypeOf<SVGSVGElement | null>()
          log.push(element)
        }}
      />
    </>,
  )

  expect(log).toStrictEqual([
    screen.getByRole("textbox", { name: "Name" }),
    screen.getByRole("button", { name: "action" }),
    screen.getByRole("img", { name: "Diagram" }),
  ])
})

it("runs child and parent effects after the entire DOM is connected", ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const parentRef = Signal<HTMLDivElement | null>(null)

  const Child = () => {
    useEffect(() => {
      const parent = parentRef.read(monitor)

      log.push(`${parent?.isConnected}:${parent?.textContent}`)
    }, [])

    return <span>child</span>
  }

  const App = () => {
    useEffect(() => {
      log.push(container.textContent ?? "")
    }, [])

    return (
      <div ref={parentRef}>
        <Child />
        <span>sibling</span>
      </div>
    )
  }

  document.body.append(container)

  const { unmount } = render(<App />, { container })

  expect(container.textContent).toBe("childsibling")
  expect(log).toStrictEqual(["true:childsibling", "childsibling"])

  unmount()
  container.remove()
})

it("runs effect re-runs after DOM updates and cancels work on unmount", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const count = Signal(0)

  const App = () => {
    const value = use(count)

    useEffect(() => {
      log.push(`start:${value}:${container.textContent}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [value])

    return <div>{value}</div>
  }

  const { act, unmount } = render(<App />, { container })

  expect(container.textContent).toBe("0")
  expect(log).toStrictEqual(["start:0:0"])

  act(() => {
    count.write(1)
  })

  expect(container.textContent).toBe("1")
  expect(log).toStrictEqual(["start:0:0", "stop:0", "start:1:1"])

  act(() => {
    count.write(2)
    unmount()
  })

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:0:0", "stop:0", "start:1:1", "stop:1"])
})

it("keeps DOM roots and their flush queues independent", () => {
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const first = render(<App />)

  expect(first.container.textContent).toBe("0")

  const second = render(<App />)

  expect(second.container.textContent).toBe("0")

  first.act(() => {
    count.write(1)
  })

  expect(first.container.textContent).toBe("1")
  expect(second.container.textContent).toBe("0")

  second.act(() => undefined)

  expect(second.container.textContent).toBe("1")

  first.unmount()

  expect(first.container.childNodes).toHaveLength(0)
  expect(second.container.textContent).toBe("1")

  second.unmount()
})

it("mounts into shadow roots, fragments, and elements from another document", () => {
  const host = document.createElement("div")
  const shadow = host.attachShadow({ mode: "open" })
  const fragment = document.createDocumentFragment()
  const otherDocument = document.implementation.createHTMLDocument()
  const container = otherDocument.createElement("main")

  const first = mount(<div>shadow</div>, shadow)

  expect(shadow.textContent).toBe("shadow")

  const second = mount(<span>fragment</span>, fragment)

  expect(fragment.textContent).toBe("fragment")

  const third = mount(<div>other</div>, container)

  expect(container.textContent).toBe("other")
  expect(container.firstChild?.ownerDocument).toBe(otherDocument)

  first.unmount()
  second.unmount()
  third.unmount()

  expect(shadow.childNodes).toHaveLength(0)
  expect(fragment.childNodes).toHaveLength(0)
  expect(container.childNodes).toHaveLength(0)
})

it("replaces existing container children and supports empty root output", () => {
  const container = document.createElement("main")
  const mode = Signal(0)

  const App = () => (use(mode) === 0 ? null : use(mode) === 1 ? "hello" : <div>hello</div>)

  container.append(document.createElement("aside"))

  const { act, unmount } = render(<App />, { container })

  expect(screen.queryByRole("complementary")).toBeNull()
  expect(container.textContent).toBe("")

  act(() => {
    mode.write(1)
  })

  expect(container.textContent).toBe("hello")
  expect(screen.getByText("hello")).toBe(container)

  act(() => {
    mode.write(2)
  })

  expect(screen.getByText("hello").textContent).toBe("hello")

  act(() => {
    mode.write(0)
  })

  expect(container.textContent).toBe("")
  expect(screen.queryByText("hello")).toBeNull()

  unmount()

  expect(container.childNodes).toHaveLength(0)
})

it("creates SVG descendants and HTML inside foreignObject", () => {
  const color = Signal("red")

  const App = () => (
    <svg role="img" aria-label="Shapes" viewBox="0 0 10 10">
      <circle aria-label="Circle" cx={5} cy={5} r={4} fill={use(color)} />
      <use aria-label="Reference" {...{ "xlink:href": "#shape" }} />
      <foreignObject>
        <div>html</div>
      </foreignObject>
    </svg>
  )

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("img", { name: "Shapes" }).namespaceURI).toBe(
    "http://www.w3.org/2000/svg",
  )
  expect(screen.getByRole("img", { name: "Shapes" }).getAttribute("viewBox")).toBe("0 0 10 10")
  expect(screen.getByLabelText("Circle").namespaceURI).toBe("http://www.w3.org/2000/svg")
  expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("red")
  expect(
    screen.getByLabelText("Reference").getAttributeNS("http://www.w3.org/1999/xlink", "href"),
  ).toBe("#shape")
  expect(screen.getByText("html").namespaceURI).toBe("http://www.w3.org/1999/xhtml")

  act(() => {
    color.write("blue")
  })

  expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("blue")

  unmount()
})

it("disconnects native listeners and clears refs on unmount", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const ref = Signal<HTMLButtonElement | null>(null)

  const { container, unmount } = render(
    <button type="button" ref={ref} onClick={() => log.push("click")}>
      click
    </button>,
  )
  const element = ref.read(monitor)

  expect(container.textContent).toBe("click")
  expect(element).toBe(screen.getByRole("button", { name: "click" }))
  expect(log).toStrictEqual([])

  await user.click(element!)

  expect(log).toStrictEqual(["click"])

  unmount()
  fireEvent.click(element!)

  expect(container.childNodes).toHaveLength(0)
  expect(ref.read(monitor)).toBeNull()
  expect(element?.parentNode).toBeNull()
  expect(log).toStrictEqual(["click"])
})

it("does nothing when unmounted twice", () => {
  const log: Array<string> = []

  const App = () => {
    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <div>hello</div>
  }

  const { container, unmount } = render(<App />)

  expect(container.textContent).toBe("hello")
  expect(log).toStrictEqual(["start"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start", "stop"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start", "stop"])
})

it("unmounts an existing root before mounting another in the same container", () => {
  const log: Array<string> = []

  const count = Signal(0)

  const App = ({ label }: { label: string }) => {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return (
      <div>
        {label}:{use(count)}
      </div>
    )
  }

  const first = render(<App label="first" />)
  const { container } = first

  expect(container.textContent).toBe("first:0")
  expect(log).toStrictEqual(["start:first"])

  count.write(1)

  const second = render(<App label="second" />, { container })

  expect(container.textContent).toBe("second:1")
  expect(snapshot(first.root)).toBeNull()
  expect(log).toStrictEqual(["start:first", "stop:first", "start:second"])

  first.act(() => {
    first.unmount()
  })
  second.act(() => {
    count.write(2)
  })

  expect(container.textContent).toBe("second:2")
  expect(log).toStrictEqual(["start:first", "stop:first", "start:second"])

  second.unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:first", "stop:first", "start:second", "stop:second"])
})

it("cleans up partial mounts when a later sibling fails to render", async ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const ref = Signal<HTMLDivElement | null>(null)
  const count = Signal(0)

  const First = () => {
    log.push("render")
    useEffect(() => {
      log.push("effect")
    }, [])

    return <div ref={ref}>{use(count)}</div>
  }

  const Broken = () => {
    throw new Error("render failed")
  }

  expect(() =>
    mount(
      <div>
        <First />
        <Broken />
      </div>,
      container,
    ),
  ).toThrow("render failed")
  expect(container.childNodes).toHaveLength(0)
  expect(ref.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["render"])

  count.write(1)
  await Promise.resolve()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["render"])

  const { unmount } = render(<div>healthy</div>, { container })

  expect(container.textContent).toBe("healthy")

  unmount()
})

it("cleans up the mounted DOM if an initial effect throws", async ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const ref = Signal<HTMLDivElement | null>(null)
  const count = Signal(0)

  const App = () => {
    log.push("render")
    useEffect(() => {
      log.push(`effect:${container.textContent}`)

      throw new Error("effect failed")
    }, [])

    return <div ref={ref}>{use(count)}</div>
  }

  expect(() => mount(<App />, container)).toThrow("effect failed")
  expect(container.childNodes).toHaveLength(0)
  expect(ref.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["render", "effect:0"])

  count.write(1)
  await Promise.resolve()

  expect(log).toStrictEqual(["render", "effect:0"])
})

it("keeps a mounted fragment reactive after it is inserted into an element", () => {
  const container = document.createElement("main")
  const fragment = document.createDocumentFragment()
  const active = Signal(false)

  const App = () => (use(active) ? <div>visible</div> : null)

  const root = mount(<App />, fragment)

  expect(fragment.textContent).toBe("")

  act(root, () => {
    container.append(fragment)
    active.write(true)
  })

  expect(container.textContent).toBe("visible")
  expect(fragment.childNodes).toHaveLength(0)

  act(root, () => {
    active.write(false)
  })

  expect(container.textContent).toBe("")

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})

it("passes native input events and keeps uncontrolled values through renders", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const tick = Signal(0)
  const value = Signal("")

  const App = () => {
    use(tick)

    return (
      <input
        aria-label="Message"
        onInput={function (this: HTMLInputElement, event: Event) {
          expect(event.currentTarget).toBe(this)

          log.push(this.value)
          value.write(this.value)
        }}
      />
    )
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("")
  expect(value.read(monitor)).toBe("")
  expect(log).toStrictEqual([])

  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

  expect(input).toBeInstanceOf(HTMLInputElement)

  await user.type(input, "hello")
  act(() => {
    tick.write(1)
  })

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })).toBe(input)
  expect(input.value).toBe("hello")
  expect(value.read(monitor)).toBe("hello")
  expect(log).toStrictEqual(["h", "he", "hel", "hell", "hello"])

  unmount()
})

it("waits for pending sibling renders before starting a newly active effect", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const active = Signal(false)
  const label = Signal("old")

  const First = () => {
    if (use(active)) {
      useEffect(() => {
        log.push(container.textContent ?? "")
      }, [])
    }

    return <span>{use(active) ? "open" : "closed"}</span>
  }

  const Second = () => <span>{use(label)}</span>

  const App = () => (
    <div>
      <First />
      <Second />
    </div>
  )

  const { act, unmount } = render(<App />, { container })

  expect(container.textContent).toBe("closedold")
  expect(log).toStrictEqual([])

  act(() => {
    active.write(true)
    label.write("new")
  })

  expect(container.textContent).toBe("opennew")
  expect(log).toStrictEqual(["opennew"])

  unmount()
})

it("connects custom elements with their properties and children already populated", ({
  monitor,
}) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const ref = Signal<HTMLElement | null>(null)

  class Probe extends HTMLElement {
    public connectedCallback(): void {
      log.push(`${this.getAttribute("data-ready")}:${this.textContent}`)
    }
  }

  customElements.define("signal-dom-probe", Probe)
  document.body.append(container)

  const { unmount } = render(
    <signal-dom-probe ref={ref} data-ready="yes">
      child
    </signal-dom-probe>,
    { container },
  )

  expect(container.textContent).toBe("child")
  expect(ref.read(monitor)).toBeInstanceOf(Probe)
  expect(ref.read(monitor)?.isConnected).toBe(true)
  expect(log).toStrictEqual(["yes:child"])

  unmount()
  container.remove()

  expect(ref.read(monitor)).toBeNull()
})

it("uses pointer capture event names without confusing them with the capture phase", () => {
  const log: Array<string> = []

  const { container, unmount } = render(
    <section
      aria-label="Pointer target"
      onGotPointerCapture={() => log.push("got")}
      onLostPointerCapture={() => log.push("lost")}
      onGotPointerCaptureCapture={() => log.push("capture")}
    />,
  )

  expect(container.textContent).toBe("")
  expect(log).toStrictEqual([])

  const element = screen.getByRole("region", { name: "Pointer target" })

  fireEvent.gotPointerCapture(element)
  fireEvent.lostPointerCapture(element)

  expect(log).toStrictEqual(["capture", "got", "lost"])

  unmount()
})
