// @vitest-environment happy-dom

import { type ReadableSignal, Signal } from "@owanturist/signal"
import { read, useEffect } from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "./helpers"

it("updates signal attributes and reflected properties without rendering the component", () => {
  const log: Array<string> = []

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

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLButtonElement>("button", { name: "click" }).outerHTML).toBe(
    '<button type="button" title="first" class="first" disabled="" aria-hidden="false" data-count="0">click</button>',
  )
  expect(log).toStrictEqual(["render"])

  const element = screen.getByRole<HTMLButtonElement>("button", { name: "click" })

  act(() => {
    label.write("second")
    count.write(2)
    hidden.write(true)
  })

  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true })).toBe(element)
  expect(element?.outerHTML).toBe(
    '<button type="button" title="second" class="second" aria-hidden="true" data-count="2">click</button>',
  )
  expect(element?.disabled).toBe(false)
  expect(log).toStrictEqual(["render"])

  unmount()
})

it("batches custom readable bindings into the root's microtask", async () => {
  const log: Array<string> = []

  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const { unmount } = render(<section aria-label="Preview" title={title} />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["read"])

  source.write("second")
  source.write("third")
  source.write("fourth")

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["read"])

  await Promise.resolve()

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("fourth")
  expect(log).toStrictEqual(["read", "read"])

  unmount()
})

it("replaces bindings before processing pending writes from the previous signal", () => {
  const log: Array<string> = []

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

  const App = () => <section aria-label="Preview" title={read(active) ? firstTitle : secondTitle} />

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["first"])

  act(() => {
    first.write("stale")
    active.write(false)
    second.write("updated")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
  expect(log).toStrictEqual(["first", "second"])

  act(() => {
    first.write("ignored")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
  expect(log).toStrictEqual(["first", "second"])

  act(() => {
    second.write("latest")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("latest")
  expect(log).toStrictEqual(["first", "second", "second"])

  unmount()
})

it("switches between signals, plain values, and removed props", () => {
  const log: Array<string> = []

  const mode = Signal<"signal" | "plain" | "removed">("signal")
  const title = Signal("bound")

  const App = () => {
    const current = read(mode)

    log.push(current)

    return (
      <section
        aria-label="Preview"
        {...(current === "removed" ? {} : { title: current === "signal" ? title : "plain" })}
      />
    )
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("bound")
  expect(log).toStrictEqual(["signal"])

  act(() => {
    mode.write("plain")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("plain")
  expect(log).toStrictEqual(["signal", "plain"])

  act(() => {
    title.write("updated")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("plain")
  expect(log).toStrictEqual(["signal", "plain"])

  act(() => {
    mode.write("signal")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
  expect(log).toStrictEqual(["signal", "plain", "signal"])

  act(() => {
    title.write("pending")
    mode.write("removed")
  })

  expect(screen.getByRole("region", { name: "Preview" }).hasAttribute("title")).toBe(false)
  expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

  act(() => {
    title.write("ignored")
  })

  expect(screen.getByRole("region", { name: "Preview" }).hasAttribute("title")).toBe(false)
  expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

  unmount()
})

it("settles bound properties before running effects", () => {
  const log: Array<string> = []

  const title = Signal("first")

  const App = () => {
    log.push("render")

    useEffect(() => {
      read(title)
      log.push(screen.getByRole("region", { name: "Preview" }).title ?? "")
    }, [])

    return <section aria-label="Preview" title={title} />
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["render", "first"])

  act(() => {
    title.write("second")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("second")
  expect(log).toStrictEqual(["render", "first", "second"])

  unmount()
})

it("disposes pending bindings when their element leaves a branch", () => {
  const log: Array<string> = []

  const active = Signal(true)
  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const App = () => (read(active) ? <section aria-label="Preview" title={title} /> : null)

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["read"])

  const element = screen.getByRole("region", { name: "Preview" })

  act(() => {
    source.write("pending")
    active.write(false)
  })

  expect(screen.queryByRole("region", { name: "Preview" })).toBeNull()
  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  act(() => {
    source.write("ignored")
  })

  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  act(() => {
    active.write(true)
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("ignored")
  expect(screen.getByRole("region", { name: "Preview" })).not.toBe(element)
  expect(log).toStrictEqual(["read", "read"])

  unmount()
})

it("disconnects pending bindings on unmount", async () => {
  const log: Array<string> = []

  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const { act, container, unmount } = render(<section aria-label="Preview" title={title} />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["read"])

  const element = screen.getByRole("region", { name: "Preview" })

  act(() => {
    source.write("pending")
    unmount()
    source.write("ignored")
  })
  await Promise.resolve()

  expect(container.childNodes).toHaveLength(0)
  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])
})

it("flushes signal bindings independently in separate roots", () => {
  const title = Signal("first")

  const first = render(<section aria-label="Preview" title={title} />)

  expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("first")

  const second = render(<section aria-label="Preview" title={title} />)

  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("first")

  first.act(() => {
    title.write("second")
  })

  expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("second")
  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("first")

  second.act(() => undefined)

  expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("second")
  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("second")

  second.act(() => {
    first.unmount()
    title.write("third")
  })

  expect(first.container.childNodes).toHaveLength(0)
  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("third")

  second.unmount()
})

it("patches bound styles using their previously resolved values", () => {
  const bound = Signal(true)
  const style = Signal<string | Record<string, number | string> | null>({
    color: "red",
    width: 10,
  })

  const App = () => <section aria-label="Preview" style={read(bound) ? style : { height: 5 }} />

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("red")
  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("10px")

  act(() => {
    style.write({ color: "blue" })
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("blue")
  expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

  act(() => {
    style.write("opacity: 0.5")
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")

  act(() => {
    bound.write(false)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")

  act(() => {
    style.write(null)
  })

  expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")

  unmount()
})

it("binds form controls one way and restores their values on render", async ({ monitor }) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const value = Signal("hello")
  const checked = Signal(true)
  const tick = Signal(0)
  const ref = Signal<HTMLInputElement | null>(null)

  const App = () => {
    read(tick)
    log.push("render")

    return (
      <section aria-label="Preview">
        <input aria-label="Message" value={value} ref={ref} />
        <input aria-label="Enabled" type="checkbox" checked={checked} />
      </section>
    )
  }

  const { act, unmount } = render(<App />)
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })
  const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
    name: "Enabled",
    checked: true,
  })

  expect(input.value).toBe("hello")
  expect(checkbox.checked).toBe(true)
  expect(value.read(monitor)).toBe("hello")
  expect(checked.read(monitor)).toBe(true)
  expect(ref.read(monitor)).toBe(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }))
  expect(log).toStrictEqual(["render"])

  await user.clear(input)
  await user.type(input, "edited")
  await user.click(checkbox)

  expect(input).toHaveValue("edited")
  expect(checkbox).not.toBeChecked()

  expect(value.read(monitor)).toBe("hello")
  expect(checked.read(monitor)).toBe(true)

  act(() => {
    tick.write(1)
  })

  expect(input.value).toBe("hello")
  expect(checkbox.checked).toBe(true)
  expect(log).toStrictEqual(["render", "render"])

  act(() => {
    value.write("updated")
    checked.write(false)
  })

  expect(input.value).toBe("updated")
  expect(checkbox.checked).toBe(false)
  expect(log).toStrictEqual(["render", "render"])

  unmount()

  expect(ref.read(monitor)).toBeNull()
})

it("applies bound select values after pending option updates", () => {
  const value = Signal("a")
  const option = Signal("a")

  const { act, unmount } = render(
    <select aria-label="Choice" value={value}>
      <option value={option}>choice</option>
      <option value="other">other</option>
    </select>,
  )

  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Choice" }).value).toBe("a")
  expect(screen.getByRole<HTMLOptionElement>("option", { name: "choice" }).value).toBe("a")

  act(() => {
    value.write("b")
    option.write("b")
  })

  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Choice" }).value).toBe("b")
  expect(screen.getByRole<HTMLOptionElement>("option", { name: "choice" }).value).toBe("b")

  unmount()
})

it("passes signals through component props unchanged", () => {
  const log: Array<string> = []

  const value = Signal("first")

  const Input = ({ source }: { source: ReadableSignal<string> }) => {
    expect(source).toBe(value)
    log.push("render")

    return <input aria-label="Message" value={source} />
  }

  const { act, unmount } = render(<Input source={value} />)

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("first")
  expect(log).toStrictEqual(["render"])

  act(() => {
    value.write("second")
  })

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("second")
  expect(log).toStrictEqual(["render"])

  unmount()
})

it("binds SVG attributes using their namespaces", () => {
  const color = Signal("red")
  const href = Signal("#first")

  const { act, unmount } = render(
    <svg>
      <circle aria-label="Circle" fill={color} />
      <use aria-label="Reference" {...{ "xlink:href": href }} />
    </svg>,
  )

  expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("red")
  expect(
    screen.getByLabelText("Reference").getAttributeNS("http://www.w3.org/1999/xlink", "href"),
  ).toBe("#first")

  act(() => {
    color.write("blue")
    href.write("#second")
  })

  expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("blue")
  expect(
    screen.getByLabelText("Reference").getAttributeNS("http://www.w3.org/1999/xlink", "href"),
  ).toBe("#second")

  unmount()
})

it("writes input edits back to a bound signal without rendering the component", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const value = Signal("first")

  const App = () => {
    log.push("render")

    return (
      <input
        aria-label="Message"
        value={value}
        onInput={(event: Event) => value.write((event.currentTarget as HTMLInputElement).value)}
      />
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("first")
  expect(value.read(monitor)).toBe("first")
  expect(log).toStrictEqual(["render"])

  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

  await user.clear(input)
  await user.type(input, "edited")

  expect(value.read(monitor)).toBe("edited")
  expect(input.value).toBe("edited")
  expect(log).toStrictEqual(["render"])

  act(() => {
    value.write("second")
  })

  expect(input.value).toBe("second")
  expect(log).toStrictEqual(["render"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
})
