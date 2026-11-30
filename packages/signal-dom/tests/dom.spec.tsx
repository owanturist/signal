// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import { h, keyed, mount, read, useEffect, useRef } from "@owanturist/signal-dom"

it("renders elements and escaped text while retaining snapshots", () => {
  const container = document.createElement("main")

  const root = mount(
    <div id="app">
      {"<hello>"}
      <span>world</span>
      {null}
      {false}
      {true}
      {undefined}
      {1}
    </div>,
    container,
  )

  expect(container.innerHTML).toBe('<div id="app">&lt;hello&gt;<span>world</span>1</div>')
  expect(root.tree()).toStrictEqual({
    tag: "div",
    props: { id: "app" },
    children: ["<hello>", { tag: "span", props: {}, children: ["world"] }, "1"],
  })

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(root.tree()).toBeNull()
})

it("retains elements and text nodes across batched reactive updates", () => {
  const container = document.createElement("main")
  const count = Signal(0)

  const App = () => <div title={String(read(count))}>count:{read(count)}</div>

  const root = mount(<App />, container)

  expect(container.textContent).toBe("count:0")
  expect(container.querySelector("div")?.title).toBe("0")

  const element = container.querySelector("div")
  const label = element?.firstChild
  const value = element?.lastChild

  count.write(1)
  count.write(2)

  expect(container.textContent).toBe("count:0")

  root.flush()

  expect(container.textContent).toBe("count:2")
  expect(container.querySelector("div")).toBe(element)
  expect(element?.firstChild).toBe(label)
  expect(element?.lastChild).toBe(value)
  expect(element?.title).toBe("2")

  root.unmount()
})

it.each([
  { name: "no key", key: undefined },
  { name: "the same key", key: "shared" },
])("reuses an element across branches that return the same tag with $name", ({ key }) => {
  const container = document.createElement("main")
  const active = Signal(true)

  const App = () => {
    if (read(active)) {
      return key === undefined ? <div>active</div> : keyed(key, () => <div>active</div>)
    }

    return key === undefined ? <div>inactive</div> : keyed(key, () => <div>inactive</div>)
  }

  const root = mount(<App />, container)

  expect(container.textContent).toBe("active")

  const element = container.querySelector("div")

  expect(element).not.toBeNull()

  active.write(false)
  root.flush()

  expect(container.textContent).toBe("inactive")
  expect(container.querySelector("div")).toBe(element)

  active.write(true)
  root.flush()

  expect(container.textContent).toBe("active")
  expect(container.querySelector("div")).toBe(element)

  root.unmount()
})

it("replaces an element across branches that return the same tag with different keys", () => {
  const container = document.createElement("main")
  const active = Signal(true)

  const App = () => {
    if (read(active)) {
      return keyed("active", () => <div>active</div>)
    }

    return keyed("inactive", () => <div>inactive</div>)
  }

  const root = mount(<App />, container)

  expect(container.textContent).toBe("active")

  const first = container.querySelector("div")

  expect(first).not.toBeNull()

  active.write(false)
  root.flush()

  expect(container.textContent).toBe("inactive")

  const second = container.querySelector("div")

  expect(second).not.toBeNull()
  expect(second).not.toBe(first)
  expect(first?.parentNode).toBeNull()

  active.write(true)
  root.flush()

  expect(container.textContent).toBe("active")
  expect(container.querySelector("div")).not.toBe(first)
  expect(container.querySelector("div")).not.toBe(second)
  expect(second?.parentNode).toBeNull()

  root.unmount()
})

it("updates the DOM automatically in a microtask", async () => {
  const container = document.createElement("main")
  const count = Signal(0)

  const App = () => read(count)

  const root = mount(<App />, container)

  expect(container.textContent).toBe("0")

  count.write(1)

  expect(container.textContent).toBe("0")

  await Promise.resolve()

  expect(container.textContent).toBe("1")

  root.unmount()
})

it("moves keyed elements while preserving their state and native listeners", () => {
  const container = document.createElement("main")
  const items = Signal(["a", "b"])

  const App = () => (
    <div>
      {read(items).map((item) =>
        keyed(item, () => {
          const count = useRef(() => Signal(0))

          return (
            <button type="button" onClick={() => count.write((value) => value + 1)}>
              {item}:{read(count)}
            </button>
          )
        }),
      )}
    </div>
  )

  const root = mount(<App />, container)

  expect(container.textContent).toBe("a:0b:0")

  const [first, second] = container.querySelectorAll("button")

  second?.click()
  root.flush()

  expect(container.textContent).toBe("a:0b:1")

  items.write(["b", "c", "a"])
  root.flush()

  expect(container.textContent).toBe("b:1c:0a:0")
  expect(container.querySelectorAll("button")[0]).toBe(second)
  expect(container.querySelectorAll("button")[2]).toBe(first)

  first?.click()
  root.flush()

  expect(container.textContent).toBe("b:1c:0a:1")

  items.write(["a"])
  root.flush()

  expect(container.textContent).toBe("a:1")
  expect(second?.parentNode).toBeNull()

  second?.click()
  root.flush()

  expect(container.textContent).toBe("a:1")

  root.unmount()
})

it("moves keyed component ranges and cleans up only removed components", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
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

  const App = () => <div>{read(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

  const root = mount(<App />, container)

  expect(container.textContent).toBe("ab")
  expect(log).toStrictEqual(["start:a", "start:b"])

  const [first, second] = container.querySelectorAll("span")

  items.write(["b", "a"])
  root.flush()

  expect(container.textContent).toBe("ba")
  expect(container.querySelectorAll("span")[0]).toBe(second)
  expect(container.querySelectorAll("span")[1]).toBe(first)
  expect(log).toStrictEqual(["start:a", "start:b"])

  items.write(["b"])
  root.flush()

  expect(container.textContent).toBe("b")
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})

it("keeps unkeyed component state and DOM nodes at their positions", () => {
  const container = document.createElement("main")
  const items = Signal(["a", "b"])

  const Row = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{read(count)}
      </button>
    )
  }

  const App = () => (
    <div>
      {read(items).map((item) => (
        <Row label={item} />
      ))}
    </div>
  )

  const root = mount(<App />, container)

  expect(container.textContent).toBe("a:0b:0")

  const [first, second] = container.querySelectorAll("button")

  first?.click()
  root.flush()

  expect(container.textContent).toBe("a:1b:0")

  items.write(["b", "a"])
  root.flush()

  expect(container.textContent).toBe("b:1a:0")
  expect(container.querySelectorAll("button")[0]).toBe(first)
  expect(container.querySelectorAll("button")[1]).toBe(second)

  root.unmount()
})

it("keeps an empty component's position when it appears without a parent render", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const mode = Signal(0)

  const Middle = () => {
    const value = read(mode)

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

  const root = mount(<App />, container)

  expect(container.textContent).toBe("beforeafter")
  expect(log).toStrictEqual(["parent"])

  mode.write(1)
  root.flush()

  expect(container.textContent).toBe("beforemiddleafter")
  expect(container.querySelector("span")).toBeNull()
  expect(log).toStrictEqual(["parent"])

  mode.write(2)
  root.flush()

  expect(container.textContent).toBe("beforemiddleafter")
  expect(container.querySelector("span")?.textContent).toBe("middle")

  mode.write(0)
  root.flush()

  expect(container.textContent).toBe("beforeafter")
  expect(container.querySelector("span")).toBeNull()
  expect(log).toStrictEqual(["parent"])

  root.unmount()
})

it("moves empty keyed components before they become visible", () => {
  const container = document.createElement("main")
  const items = Signal(["a", "b"])
  const active = Signal(false)

  const Row = ({ label }: { label: string }) => (read(active) ? <span>{label}</span> : null)

  const App = () => <div>{read(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

  const root = mount(<App />, container)

  expect(container.textContent).toBe("")

  items.write(["b", "a"])
  root.flush()

  expect(container.textContent).toBe("")

  active.write(true)
  root.flush()

  expect(container.textContent).toBe("ba")

  root.unmount()
})

it("replaces an element when its tag or key changes", () => {
  const container = document.createElement("main")
  const tag = Signal("div")
  const identity = Signal("first")

  const App = () => keyed(read(identity), () => h(read(tag), {}, ["content"]))

  const root = mount(<App />, container)

  expect(container.querySelector("div")?.textContent).toBe("content")

  const first = container.querySelector("div")

  tag.write("span")
  root.flush()

  expect(container.querySelector("div")).toBeNull()
  expect(container.querySelector("span")?.textContent).toBe("content")
  expect(first?.parentNode).toBeNull()

  const second = container.querySelector("span")

  identity.write("second")
  root.flush()

  expect(container.querySelector("span")?.textContent).toBe("content")
  expect(container.querySelector("span")).not.toBe(second)
  expect(second?.parentNode).toBeNull()

  root.unmount()
})

it("updates and removes attributes and reflected properties", () => {
  const container = document.createElement("main")
  const active = Signal(true)

  const App = () => (
    <button
      type="button"
      {...(read(active)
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

  const root = mount(<App />, container)

  expect(container.querySelector("button")?.outerHTML).toBe(
    '<button type="button" id="send" class="primary" title="send" disabled="" aria-hidden="false" data-ready="true">send</button>',
  )
  expect(container.querySelector("button")?.disabled).toBe(true)

  const element = container.querySelector("button")

  active.write(false)
  root.flush()

  expect(container.querySelector("button")).toBe(element)
  expect(container.querySelector("button")?.className).toBe("secondary")
  expect(container.querySelector("button")?.hasAttribute("id")).toBe(false)
  expect(container.querySelector("button")?.hasAttribute("title")).toBe(false)
  expect(container.querySelector("button")?.getAttribute("aria-hidden")).toBe("true")
  expect(container.querySelector("button")?.getAttribute("data-ready")).toBe("false")
  expect(container.querySelector("button")?.disabled).toBe(false)

  root.unmount()
})

it("supports for and htmlFor while keeping custom attributes on custom elements", () => {
  const container = document.createElement("main")

  const root = mount(
    <div>
      <label htmlFor="name">name</label>
      <label for="native">native</label>
      <my-field data-value={0} ready={true} />
    </div>,
    container,
  )

  expect(container.querySelector("label")?.htmlFor).toBe("name")
  expect(container.querySelectorAll("label")[1]?.htmlFor).toBe("native")
  expect(container.querySelector("my-field")?.getAttribute("data-value")).toBe("0")
  expect(container.querySelector("my-field")?.hasAttribute("ready")).toBe(true)

  root.unmount()
})

it("updates event callbacks without replacing native listeners", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const label = Signal<string | null>("first")
  const tick = Signal(0)

  const App = () => {
    read(tick)

    const current = read(label)

    return (
      <button type="button" onClick={current === null ? undefined : () => log.push(current)}>
        click
      </button>
    )
  }

  const root = mount(<App />, container)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([])

  const element = container.querySelector("button")!
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  element.click()

  expect(log).toStrictEqual(["first"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  label.write("second")
  tick.write(1)
  root.flush()
  element.click()

  expect(log).toStrictEqual(["first", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  tick.write(2)
  root.flush()
  element.click()

  expect(log).toStrictEqual(["first", "second", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  label.write(null)
  root.flush()
  element.click()

  expect(log).toStrictEqual(["first", "second", "second"])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)

  label.write("third")
  root.flush()
  element.click()

  expect(log).toStrictEqual(["first", "second", "second", "third"])
  expect(addListener).toHaveBeenCalledExactlyOnceWith("click", expect.any(Function), false)
  expect(removeListener).toHaveBeenCalledOnce()

  root.unmount()
  element.click()

  expect(log).toStrictEqual(["first", "second", "second", "third"])
  expect(addListener).toHaveBeenCalledOnce()
  expect(removeListener).toHaveBeenCalledTimes(2)
  expect(removeListener).toHaveBeenLastCalledWith("click", addListener.mock.calls[0]?.[1], false)
})

it("updates capture and bubbling callbacks while preserving native event order and targets", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const label = Signal("first")

  const App = () => {
    const current = read(label)

    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: verifies native event propagation through a parent element.
      <div
        onClickCapture={function (this: HTMLDivElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(container.querySelector("div"))
          expect(event.target).toBe(container.querySelector("button"))
          log.push("capture", current)
        }}
        onClick={function (this: HTMLDivElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(container.querySelector("div"))
          expect(event.target).toBe(container.querySelector("button"))
          log.push("bubble", current)
        }}
      >
        <button
          type="button"
          onClick={() => log.push("target")}
          onDoubleClick={() => log.push("double")}
        >
          click
        </button>
      </div>
    )
  }

  const root = mount(<App />, container)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([])

  const element = container.querySelector("div")!
  const addListener = vi.spyOn(element, "addEventListener")
  const removeListener = vi.spyOn(element, "removeEventListener")

  container.querySelector("button")?.click()

  expect(log).toStrictEqual(["capture", "first", "target", "bubble", "first"])

  container.querySelector("button")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))

  expect(log).toStrictEqual(["capture", "first", "target", "bubble", "first", "double"])

  label.write("second")
  root.flush()
  container.querySelector("button")?.click()

  expect(log).toStrictEqual([
    "capture",
    "first",
    "target",
    "bubble",
    "first",
    "double",
    "capture",
    "second",
    "target",
    "bubble",
    "second",
  ])
  expect(addListener).not.toHaveBeenCalled()
  expect(removeListener).not.toHaveBeenCalled()

  root.unmount()

  expect(removeListener).toHaveBeenCalledTimes(2)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), true)
  expect(removeListener).toHaveBeenCalledWith("click", expect.any(Function), false)
})

it("keeps event reads untracked even when an effect dispatches the event", ({ monitor }) => {
  const log: Array<number> = []

  const container = document.createElement("main")
  const source = Signal(0)
  const ref = Signal<HTMLButtonElement | null>(null)

  const App = () => {
    useEffect(() => {
      ref.read(monitor)?.click()
    }, [])

    return (
      <button
        type="button"
        ref={ref}
        onClick={() => {
          expect(read((current) => current)).toBe(monitor)
          log.push(read(source))
        }}
      >
        click
      </button>
    )
  }

  const root = mount(<App />, container)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([0])

  source.write(1)
  root.flush()

  expect(log).toStrictEqual([0])

  ref.read(monitor)?.click()

  expect(log).toStrictEqual([0, 1])

  root.unmount()
})

it("updates style objects, CSS text, custom properties, and removed styles", () => {
  const container = document.createElement("main")
  const style = Signal<unknown>({
    width: 20,
    opacity: 0.5,
    backgroundColor: "red",
    "--color": "blue",
  })

  const App = () => <div style={read(style)} />

  const root = mount(<App />, container)

  expect(container.querySelector("div")?.style.width).toBe("20px")
  expect(container.querySelector("div")?.style.opacity).toBe("0.5")
  expect(container.querySelector("div")?.style.backgroundColor).toBe("red")
  expect(container.querySelector("div")?.style.getPropertyValue("--color")).toBe("blue")

  style.write({ width: 0, "--color": "green" })
  root.flush()

  expect(container.querySelector("div")?.style.width).toBe("0px")
  expect(container.querySelector("div")?.style.opacity).toBe("")
  expect(container.querySelector("div")?.style.backgroundColor).toBe("")
  expect(container.querySelector("div")?.style.getPropertyValue("--color")).toBe("green")

  style.write("color: purple;")
  root.flush()

  expect(container.querySelector("div")?.style.color).toBe("purple")
  expect(container.querySelector("div")?.style.width).toBe("")

  style.write({ height: 10 })
  root.flush()

  expect(container.querySelector("div")?.style.height).toBe("10px")
  expect(container.querySelector("div")?.style.color).toBe("")

  style.write(null)
  root.flush()

  expect(container.querySelector("div")?.style.cssText).toBe("")

  root.unmount()
})

it("restores controlled values and checked state even when the props did not change", () => {
  const container = document.createElement("main")
  const tick = Signal(0)

  const App = () => {
    read(tick)

    return (
      <div>
        <input value="hello" />
        <input type="checkbox" checked={true} />
      </div>
    )
  }

  const root = mount(<App />, container)

  expect(container.querySelectorAll("input")[0]?.value).toBe("hello")
  expect(container.querySelectorAll("input")[1]?.checked).toBe(true)

  const text = container.querySelectorAll("input")[0]!
  const checkbox = container.querySelectorAll("input")[1]!

  expect(text).toBeInstanceOf(HTMLInputElement)
  expect(checkbox).toBeInstanceOf(HTMLInputElement)

  text.value = "edited"
  checkbox.checked = false
  tick.write(1)
  root.flush()

  expect(text.value).toBe("hello")
  expect(checkbox.checked).toBe(true)

  root.unmount()
})

it("applies select values after creating and updating option children", () => {
  const container = document.createElement("main")
  const value = Signal("b")

  const App = () => (
    <select value={read(value)}>
      <option value="a">A</option>
      <option value="b">B</option>
    </select>
  )

  const root = mount(<App />, container)

  expect(container.querySelector("select")?.value).toBe("b")
  expect(container.querySelectorAll("option")[0]?.selected).toBe(false)
  expect(container.querySelectorAll("option")[1]?.selected).toBe(true)

  value.write("a")
  root.flush()

  expect(container.querySelector("select")?.value).toBe("a")
  expect(container.querySelectorAll("option")[0]?.selected).toBe(true)
  expect(container.querySelectorAll("option")[1]?.selected).toBe(false)

  root.unmount()
})

it("publishes signal refs before effects and clears replaced and unmounted refs", ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const first = Signal<HTMLDivElement | null>(null)
  const second = Signal<HTMLDivElement | null>(null)
  const selected = Signal(true)

  const App = () => {
    const ref = read(selected) ? first : second

    useEffect(() => {
      log.push(ref.read(monitor)?.textContent ?? "missing")
    }, [ref])

    return <div ref={ref}>ready</div>
  }

  const root = mount(<App />, container)
  const element = first.read(monitor)

  expect(container.textContent).toBe("ready")
  expect(element).toBe(container.querySelector("div"))
  expect(second.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["ready"])

  selected.write(false)
  root.flush()

  expect(first.read(monitor)).toBeNull()
  expect(second.read(monitor)).toBe(element)
  expect(log).toStrictEqual(["ready", "ready"])

  root.unmount()

  expect(second.read(monitor)).toBeNull()
  expect(container.childNodes).toHaveLength(0)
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

  const root = mount(<App />, container)

  expect(container.textContent).toBe("childsibling")
  expect(log).toStrictEqual(["true:childsibling", "childsibling"])

  root.unmount()
  container.remove()
})

it("runs effect re-runs after DOM updates and cancels work on unmount", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const count = Signal(0)

  const App = () => {
    const value = read(count)

    useEffect(() => {
      log.push(`start:${value}:${container.textContent}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [value])

    return <div>{value}</div>
  }

  const root = mount(<App />, container)

  expect(container.textContent).toBe("0")
  expect(log).toStrictEqual(["start:0:0"])

  count.write(1)
  root.flush()

  expect(container.textContent).toBe("1")
  expect(log).toStrictEqual(["start:0:0", "stop:0", "start:1:1"])

  count.write(2)
  root.unmount()
  root.flush()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:0:0", "stop:0", "start:1:1", "stop:1"])
})

it("keeps DOM roots and their flush queues independent", () => {
  const firstContainer = document.createElement("main")
  const secondContainer = document.createElement("main")
  const count = Signal(0)

  const App = () => <div>{read(count)}</div>

  const first = mount(<App />, firstContainer)

  expect(firstContainer.textContent).toBe("0")

  const second = mount(<App />, secondContainer)

  expect(secondContainer.textContent).toBe("0")

  count.write(1)
  first.flush()

  expect(firstContainer.textContent).toBe("1")
  expect(secondContainer.textContent).toBe("0")

  second.flush()

  expect(secondContainer.textContent).toBe("1")

  first.unmount()

  expect(firstContainer.childNodes).toHaveLength(0)
  expect(secondContainer.textContent).toBe("1")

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

  const App = () => (read(mode) === 0 ? null : read(mode) === 1 ? "hello" : <div>hello</div>)

  container.append(document.createElement("aside"))

  const root = mount(<App />, container)

  expect(container.querySelector("aside")).toBeNull()
  expect(container.textContent).toBe("")

  mode.write(1)
  root.flush()

  expect(container.textContent).toBe("hello")
  expect(container.querySelector("div")).toBeNull()

  mode.write(2)
  root.flush()

  expect(container.querySelector("div")?.textContent).toBe("hello")

  mode.write(0)
  root.flush()

  expect(container.textContent).toBe("")
  expect(container.querySelector("div")).toBeNull()

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})

it("creates SVG descendants and HTML inside foreignObject", () => {
  const container = document.createElement("main")
  const color = Signal("red")

  const App = () => (
    <svg viewBox="0 0 10 10">
      <circle cx={5} cy={5} r={4} fill={read(color)} />
      <use {...{ "xlink:href": "#shape" }} />
      <foreignObject>
        <div>html</div>
      </foreignObject>
    </svg>
  )

  const root = mount(<App />, container)

  expect(container.querySelector("svg")?.namespaceURI).toBe("http://www.w3.org/2000/svg")
  expect(container.querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 10 10")
  expect(container.querySelector("circle")?.namespaceURI).toBe("http://www.w3.org/2000/svg")
  expect(container.querySelector("circle")?.getAttribute("fill")).toBe("red")
  expect(
    container.querySelector("use")?.getAttributeNS("http://www.w3.org/1999/xlink", "href"),
  ).toBe("#shape")
  expect(container.querySelector("foreignObject div")?.namespaceURI).toBe(
    "http://www.w3.org/1999/xhtml",
  )

  color.write("blue")
  root.flush()

  expect(container.querySelector("circle")?.getAttribute("fill")).toBe("blue")

  root.unmount()
})

it("disconnects native listeners and clears refs on unmount", ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const ref = Signal<HTMLButtonElement | null>(null)

  const root = mount(
    <button type="button" ref={ref} onClick={() => log.push("click")}>
      click
    </button>,
    container,
  )
  const element = ref.read(monitor)

  expect(container.textContent).toBe("click")
  expect(element).toBe(container.querySelector("button"))
  expect(log).toStrictEqual([])

  element?.click()

  expect(log).toStrictEqual(["click"])

  root.unmount()
  element?.click()

  expect(container.childNodes).toHaveLength(0)
  expect(ref.read(monitor)).toBeNull()
  expect(element?.parentNode).toBeNull()
  expect(log).toStrictEqual(["click"])
})

it("does nothing when unmounted twice", () => {
  const log: Array<string> = []

  const container = document.createElement("main")

  const App = () => {
    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <div>hello</div>
  }

  const root = mount(<App />, container)

  expect(container.textContent).toBe("hello")
  expect(log).toStrictEqual(["start"])

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start", "stop"])

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start", "stop"])
})

it("unmounts an existing root before mounting another in the same container", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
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
        {label}:{read(count)}
      </div>
    )
  }

  const first = mount(<App label="first" />, container)

  expect(container.textContent).toBe("first:0")
  expect(log).toStrictEqual(["start:first"])

  count.write(1)

  const second = mount(<App label="second" />, container)

  expect(container.textContent).toBe("second:1")
  expect(first.tree()).toBeNull()
  expect(log).toStrictEqual(["start:first", "stop:first", "start:second"])

  first.flush()
  first.unmount()
  count.write(2)
  second.flush()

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

    return <div ref={ref}>{read(count)}</div>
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

  const healthy = mount(<div>healthy</div>, container)

  expect(container.textContent).toBe("healthy")

  healthy.unmount()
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

    return <div ref={ref}>{read(count)}</div>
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

  const App = () => (read(active) ? <div>visible</div> : null)

  const root = mount(<App />, fragment)

  expect(fragment.textContent).toBe("")

  container.append(fragment)
  active.write(true)
  root.flush()

  expect(container.textContent).toBe("visible")
  expect(fragment.childNodes).toHaveLength(0)

  active.write(false)
  root.flush()

  expect(container.textContent).toBe("")

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})

it("passes native input events and keeps uncontrolled values through renders", ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const tick = Signal(0)
  const value = Signal("")

  const App = () => {
    read(tick)

    return (
      <input
        onInput={function (this: HTMLInputElement, event: Event) {
          expect(event.currentTarget).toBe(this)

          const input = container.querySelector("input")

          log.push(input?.value ?? "")
          value.write(input?.value ?? "")
        }}
      />
    )
  }

  const root = mount(<App />, container)

  expect(container.querySelector("input")?.value).toBe("")
  expect(value.read(monitor)).toBe("")
  expect(log).toStrictEqual([])

  const input = container.querySelector("input")!

  expect(input).toBeInstanceOf(HTMLInputElement)

  input.value = "hello"
  input.dispatchEvent(new Event("input", { bubbles: true }))
  tick.write(1)
  root.flush()

  expect(container.querySelector("input")).toBe(input)
  expect(input.value).toBe("hello")
  expect(value.read(monitor)).toBe("hello")
  expect(log).toStrictEqual(["hello"])

  root.unmount()
})

it("waits for pending sibling renders before starting a newly active effect", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const active = Signal(false)
  const label = Signal("old")

  const First = () => {
    if (read(active)) {
      useEffect(() => {
        log.push(container.textContent ?? "")
      }, [])
    }

    return <span>{read(active) ? "open" : "closed"}</span>
  }

  const Second = () => <span>{read(label)}</span>

  const App = () => (
    <div>
      <First />
      <Second />
    </div>
  )

  const root = mount(<App />, container)

  expect(container.textContent).toBe("closedold")
  expect(log).toStrictEqual([])

  active.write(true)
  label.write("new")
  root.flush()

  expect(container.textContent).toBe("opennew")
  expect(log).toStrictEqual(["opennew"])

  root.unmount()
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

  const root = mount(
    <signal-dom-probe ref={ref} data-ready="yes">
      child
    </signal-dom-probe>,
    container,
  )

  expect(container.textContent).toBe("child")
  expect(ref.read(monitor)).toBeInstanceOf(Probe)
  expect(ref.read(monitor)?.isConnected).toBe(true)
  expect(log).toStrictEqual(["yes:child"])

  root.unmount()
  container.remove()

  expect(ref.read(monitor)).toBeNull()
})

it("uses pointer capture event names without confusing them with the capture phase", () => {
  const log: Array<string> = []

  const container = document.createElement("main")

  const root = mount(
    <div
      onGotPointerCapture={() => log.push("got")}
      onLostPointerCapture={() => log.push("lost")}
      onGotPointerCaptureCapture={() => log.push("capture")}
    />,
    container,
  )

  expect(container.textContent).toBe("")
  expect(log).toStrictEqual([])

  const element = container.querySelector("div")

  element?.dispatchEvent(new Event("gotpointercapture"))
  element?.dispatchEvent(new Event("lostpointercapture"))

  expect(log).toStrictEqual(["capture", "got", "lost"])

  root.unmount()
})
