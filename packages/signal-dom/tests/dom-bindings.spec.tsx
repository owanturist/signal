// @vitest-environment happy-dom

import { type ReadableSignal, Signal } from "@owanturist/signal"
import { mount, read, useEffect } from "@owanturist/signal-dom"

it("updates signal attributes and reflected properties without rendering the component", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const label = Signal("first")
  const count = Signal(0)
  const disabled = Signal((monitor) => count.read(monitor) === 0)
  const hidden = Signal(false)

  const App = () => {
    log.push("render")

    return (
      <button
        type="button"
        title={label}
        class={label}
        disabled={disabled}
        aria-hidden={hidden}
        data-count={count}
      >
        click
      </button>
    )
  }

  const root = mount(<App />, container)

  expect(container.querySelector("button")?.outerHTML).toBe(
    '<button type="button" title="first" class="first" disabled="" aria-hidden="false" data-count="0">click</button>',
  )
  expect(log).toStrictEqual(["render"])

  const element = container.querySelector("button")

  label.write("second")
  count.write(2)
  hidden.write(true)
  root.flush()

  expect(container.querySelector("button")).toBe(element)
  expect(element?.outerHTML).toBe(
    '<button type="button" title="second" class="second" aria-hidden="true" data-count="2">click</button>',
  )
  expect(element?.disabled).toBe(false)
  expect(log).toStrictEqual(["render"])

  root.unmount()
})

it("batches custom readable bindings into the root's microtask", async () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const root = mount(<div title={title} />, container)

  expect(container.querySelector("div")?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  source.write("second")
  source.write("third")
  source.write("fourth")

  expect(container.querySelector("div")?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  await Promise.resolve()

  expect(container.querySelector("div")?.title).toBe("fourth")
  expect(log).toStrictEqual(["read", "read"])

  root.unmount()
})

it("replaces bindings before processing pending writes from the previous signal", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const active = Signal(true)
  const first = Signal("first")
  const second = Signal("second")
  const firstTitle: ReadableSignal<string> = {
    read(monitor) {
      log.push("first")

      return first.read(monitor)
    },
  }
  const secondTitle: ReadableSignal<string> = {
    read(monitor) {
      log.push("second")

      return second.read(monitor)
    },
  }

  const App = () => <div title={read(active) ? firstTitle : secondTitle} />

  const root = mount(<App />, container)

  expect(container.querySelector("div")?.title).toBe("first")
  expect(log).toStrictEqual(["first"])

  first.write("stale")
  active.write(false)
  second.write("updated")
  root.flush()

  expect(container.querySelector("div")?.title).toBe("updated")
  expect(log).toStrictEqual(["first", "second"])

  first.write("ignored")
  root.flush()

  expect(container.querySelector("div")?.title).toBe("updated")
  expect(log).toStrictEqual(["first", "second"])

  second.write("latest")
  root.flush()

  expect(container.querySelector("div")?.title).toBe("latest")
  expect(log).toStrictEqual(["first", "second", "second"])

  root.unmount()
})

it("switches between signals, plain values, and removed props", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const mode = Signal<"signal" | "plain" | "removed">("signal")
  const title = Signal("bound")

  const App = () => {
    const current = read(mode)

    log.push(current)

    return (
      <div {...(current === "removed" ? {} : { title: current === "signal" ? title : "plain" })} />
    )
  }

  const root = mount(<App />, container)

  expect(container.querySelector("div")?.title).toBe("bound")
  expect(log).toStrictEqual(["signal"])

  mode.write("plain")
  root.flush()

  expect(container.querySelector("div")?.title).toBe("plain")
  expect(log).toStrictEqual(["signal", "plain"])

  title.write("updated")
  root.flush()

  expect(container.querySelector("div")?.title).toBe("plain")
  expect(log).toStrictEqual(["signal", "plain"])

  mode.write("signal")
  root.flush()

  expect(container.querySelector("div")?.title).toBe("updated")
  expect(log).toStrictEqual(["signal", "plain", "signal"])

  title.write("pending")
  mode.write("removed")
  root.flush()

  expect(container.querySelector("div")?.hasAttribute("title")).toBe(false)
  expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

  title.write("ignored")
  root.flush()

  expect(container.querySelector("div")?.hasAttribute("title")).toBe(false)
  expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

  root.unmount()
})

it("settles bound properties before running effects", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const title = Signal("first")

  const App = () => {
    log.push("render")

    useEffect(() => {
      read(title)
      log.push(container.querySelector("div")?.title ?? "")
    }, [])

    return <div title={title} />
  }

  const root = mount(<App />, container)

  expect(container.querySelector("div")?.title).toBe("first")
  expect(log).toStrictEqual(["render", "first"])

  title.write("second")
  root.flush()

  expect(container.querySelector("div")?.title).toBe("second")
  expect(log).toStrictEqual(["render", "first", "second"])

  root.unmount()
})

it("disposes pending bindings when their element leaves a branch", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const active = Signal(true)
  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const App = () => (read(active) ? <div title={title} /> : null)

  const root = mount(<App />, container)

  expect(container.querySelector("div")?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  const element = container.querySelector("div")

  source.write("pending")
  active.write(false)
  root.flush()

  expect(container.querySelector("div")).toBeNull()
  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  source.write("ignored")
  root.flush()

  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  active.write(true)
  root.flush()

  expect(container.querySelector("div")?.title).toBe("ignored")
  expect(container.querySelector("div")).not.toBe(element)
  expect(log).toStrictEqual(["read", "read"])

  root.unmount()
})

it("disconnects pending bindings on unmount", async () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const root = mount(<div title={title} />, container)

  expect(container.querySelector("div")?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  const element = container.querySelector("div")

  source.write("pending")
  root.unmount()
  source.write("ignored")
  root.flush()
  await Promise.resolve()

  expect(container.childNodes).toHaveLength(0)
  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])
})

it("flushes signal bindings independently in separate roots", () => {
  const firstContainer = document.createElement("main")
  const secondContainer = document.createElement("main")
  const title = Signal("first")

  const first = mount(<div title={title} />, firstContainer)
  const second = mount(<div title={title} />, secondContainer)

  expect(firstContainer.querySelector("div")?.title).toBe("first")
  expect(secondContainer.querySelector("div")?.title).toBe("first")

  title.write("second")
  first.flush()

  expect(firstContainer.querySelector("div")?.title).toBe("second")
  expect(secondContainer.querySelector("div")?.title).toBe("first")

  second.flush()

  expect(firstContainer.querySelector("div")?.title).toBe("second")
  expect(secondContainer.querySelector("div")?.title).toBe("second")

  first.unmount()
  title.write("third")
  second.flush()

  expect(firstContainer.childNodes).toHaveLength(0)
  expect(secondContainer.querySelector("div")?.title).toBe("third")

  second.unmount()
})

it("patches bound styles using their previously resolved values", () => {
  const container = document.createElement("main")
  const bound = Signal(true)
  const style = Signal<string | Record<string, number | string> | null>({
    color: "red",
    width: 10,
  })

  const App = () => <div style={read(bound) ? style : { height: 5 }} />

  const root = mount(<App />, container)

  expect(container.querySelector("div")?.style.color).toBe("red")
  expect(container.querySelector("div")?.style.width).toBe("10px")

  style.write({ color: "blue" })
  root.flush()

  expect(container.querySelector("div")?.style.color).toBe("blue")
  expect(container.querySelector("div")?.style.width).toBe("")

  style.write("opacity: 0.5")
  root.flush()

  expect(container.querySelector("div")?.style.color).toBe("")
  expect(container.querySelector("div")?.style.opacity).toBe("0.5")

  bound.write(false)
  root.flush()

  expect(container.querySelector("div")?.style.opacity).toBe("")
  expect(container.querySelector("div")?.style.height).toBe("5px")

  style.write(null)
  root.flush()

  expect(container.querySelector("div")?.style.height).toBe("5px")

  root.unmount()
})

it("binds form controls one way and restores their values on render", ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const value = Signal("hello")
  const checked = Signal(true)
  const tick = Signal(0)
  const ref = Signal<HTMLInputElement | null>(null)

  const App = () => {
    read(tick)
    log.push("render")

    return (
      <div>
        <input value={value} ref={ref} />
        <input type="checkbox" checked={checked} />
      </div>
    )
  }

  const root = mount(<App />, container)
  const [input, checkbox] = Array.from(container.querySelectorAll("input")) as [
    HTMLInputElement,
    HTMLInputElement,
  ]

  expect(input.value).toBe("hello")
  expect(checkbox.checked).toBe(true)
  expect(value.read(monitor)).toBe("hello")
  expect(checked.read(monitor)).toBe(true)
  expect(ref.read(monitor)).toBe(container.querySelector("input"))
  expect(log).toStrictEqual(["render"])

  input.value = "edited"
  checkbox.checked = false
  input.dispatchEvent(new Event("input", { bubbles: true }))
  checkbox.dispatchEvent(new Event("change", { bubbles: true }))

  expect(value.read(monitor)).toBe("hello")
  expect(checked.read(monitor)).toBe(true)

  tick.write(1)
  root.flush()

  expect(input.value).toBe("hello")
  expect(checkbox.checked).toBe(true)
  expect(log).toStrictEqual(["render", "render"])

  value.write("updated")
  checked.write(false)
  root.flush()

  expect(input.value).toBe("updated")
  expect(checkbox.checked).toBe(false)
  expect(log).toStrictEqual(["render", "render"])

  root.unmount()

  expect(ref.read(monitor)).toBeNull()
})

it("applies bound select values after pending option updates", () => {
  const container = document.createElement("main")
  const value = Signal("a")
  const option = Signal("a")

  const root = mount(
    <select value={value}>
      <option value={option}>choice</option>
      <option value="other">other</option>
    </select>,
    container,
  )

  expect(container.querySelector("select")?.value).toBe("a")
  expect(container.querySelector("option")?.value).toBe("a")

  value.write("b")
  option.write("b")
  root.flush()

  expect(container.querySelector("select")?.value).toBe("b")
  expect(container.querySelector("option")?.value).toBe("b")

  root.unmount()
})

it("passes signals through component props unchanged", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const value = Signal("first")

  const Input = ({ source }: { source: ReadableSignal<string> }) => {
    expect(source).toBe(value)
    log.push("render")

    return <input value={source} />
  }

  const root = mount(<Input source={value} />, container)

  expect(container.querySelector("input")?.value).toBe("first")
  expect(log).toStrictEqual(["render"])

  value.write("second")
  root.flush()

  expect(container.querySelector("input")?.value).toBe("second")
  expect(log).toStrictEqual(["render"])

  root.unmount()
})

it("binds SVG attributes using their namespaces", () => {
  const container = document.createElement("main")
  const color = Signal("red")
  const href = Signal("#first")

  const root = mount(
    <svg>
      <circle fill={color} />
      <use {...{ "xlink:href": href }} />
    </svg>,
    container,
  )

  expect(container.querySelector("circle")?.getAttribute("fill")).toBe("red")
  expect(
    container.querySelector("use")?.getAttributeNS("http://www.w3.org/1999/xlink", "href"),
  ).toBe("#first")

  color.write("blue")
  href.write("#second")
  root.flush()

  expect(container.querySelector("circle")?.getAttribute("fill")).toBe("blue")
  expect(
    container.querySelector("use")?.getAttributeNS("http://www.w3.org/1999/xlink", "href"),
  ).toBe("#second")

  root.unmount()
})

it("writes input edits back to a bound signal without rendering the component", ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const value = Signal("first")

  const App = () => {
    log.push("render")

    return (
      <input
        value={value}
        onInput={(event: Event) => value.write((event.currentTarget as HTMLInputElement).value)}
      />
    )
  }

  const root = mount(<App />, container)

  expect(container.querySelector("input")?.value).toBe("first")
  expect(value.read(monitor)).toBe("first")
  expect(log).toStrictEqual(["render"])

  const input = container.querySelector("input")!

  input.value = "edited"
  input.dispatchEvent(new Event("input", { bubbles: true }))
  root.flush()

  expect(value.read(monitor)).toBe("edited")
  expect(input.value).toBe("edited")
  expect(log).toStrictEqual(["render"])

  value.write("second")
  root.flush()

  expect(input.value).toBe("second")
  expect(log).toStrictEqual(["render"])

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})
