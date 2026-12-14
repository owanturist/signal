import { type ReadableSignal, Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

describe("update", () => {
  it("patches attributes and reflected properties without rendering the component", async () => {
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
          className={label}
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

    await act(() => {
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
})

describe("replacement", () => {
  it("replaces bindings before processing pending writes from the previous signal", async () => {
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

    const App = () => (
      <section aria-label="Preview" title={use(active) ? firstTitle : secondTitle} />
    )

    const { act, unmount } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
    expect(log).toStrictEqual(["first"])

    await act(() => {
      first.write("stale")
      active.write(false)
      second.write("updated")
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
    expect(log).toStrictEqual(["first", "second"])

    await act(() => {
      first.write("ignored")
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
    expect(log).toStrictEqual(["first", "second"])

    await act(() => {
      second.write("latest")
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("latest")
    expect(log).toStrictEqual(["first", "second", "second"])

    unmount()
  })

  it("switches between signals, plain values, and removed props", async () => {
    const log: Array<string> = []

    const mode = Signal<"signal" | "plain" | "removed">("signal")
    const title = Signal("bound")

    const App = () => {
      const current = use(mode)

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

    await act(() => {
      mode.write("plain")
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("plain")
    expect(log).toStrictEqual(["signal", "plain"])

    await act(() => {
      title.write("updated")
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("plain")
    expect(log).toStrictEqual(["signal", "plain"])

    await act(() => {
      mode.write("signal")
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
    expect(log).toStrictEqual(["signal", "plain", "signal"])

    await act(() => {
      title.write("pending")
      mode.write("removed")
    })

    expect(screen.getByRole("region", { name: "Preview" }).hasAttribute("title")).toBe(false)
    expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

    await act(() => {
      title.write("ignored")
    })

    expect(screen.getByRole("region", { name: "Preview" }).hasAttribute("title")).toBe(false)
    expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

    unmount()
  })
})

describe("unmount", () => {
  it("discards pending writes when the element leaves its branch", async () => {
    const log: Array<string> = []

    const active = Signal(true)
    const source = Signal("first")
    const title: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")

        return source.read(monitor)
      },
    }

    const App = () => (use(active) ? <section aria-label="Preview" title={title} /> : null)

    const { act, unmount } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
    expect(log).toStrictEqual(["read"])

    const element = screen.getByRole("region", { name: "Preview" })

    await act(() => {
      source.write("pending")
      active.write(false)
    })

    expect(screen.queryByRole("region", { name: "Preview" })).toBeNull()
    expect(element?.title).toBe("first")
    expect(log).toStrictEqual(["read"])

    await act(() => {
      source.write("ignored")
    })

    expect(element?.title).toBe("first")
    expect(log).toStrictEqual(["read"])

    await act(() => {
      active.write(true)
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("ignored")
    expect(screen.getByRole("region", { name: "Preview" })).not.toBe(element)
    expect(log).toStrictEqual(["read", "read"])

    unmount()
  })

  it("disconnects bindings and discards pending writes", async () => {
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

    await act(() => {
      source.write("pending")
      unmount()
      source.write("ignored")
    })
    await Promise.resolve()

    expect(container.childNodes).toHaveLength(0)
    expect(element?.title).toBe("first")
    expect(log).toStrictEqual(["read"])
  })
})

describe("commit-order-and-roots", () => {
  it("settles bound properties before running effects", async () => {
    const log: Array<string> = []

    const title = Signal("first")

    const App = () => {
      log.push("render")

      useEffect(() => {
        use(title)
        log.push(screen.getByRole("region", { name: "Preview" }).title ?? "")
      }, [])

      return <section aria-label="Preview" title={title} />
    }

    const { act, unmount } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
    expect(log).toStrictEqual(["render", "first"])

    await act(() => {
      title.write("second")
    })

    expect(screen.getByRole("region", { name: "Preview" }).title).toBe("second")
    expect(log).toStrictEqual(["render", "first", "second"])

    unmount()
  })

  it("flushes signal bindings independently in separate roots", async () => {
    const title = Signal("first")

    const first = render(<section aria-label="Preview" title={title} />)

    expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("first")

    const second = render(<section aria-label="Preview" title={title} />)

    expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("first")

    const firstUpdate = first.act(() => {
      title.write("second")
    })

    expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("second")
    expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("first")

    await Promise.all([firstUpdate, second.act()])

    expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("second")
    expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("second")

    await second.act(() => {
      first.unmount()
      title.write("third")
    })

    expect(first.container.childNodes).toHaveLength(0)
    expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("third")

    second.unmount()
  })
})

describe("errors-and-owner", () => {
  it("keeps hidden bindings reactive and disposes them after reveal and removal", async () => {
    const pending = deferred<string>()
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const promise = Signal(ready)
    const title = Signal("first")
    const active = Signal(true)

    const Content = () => <p title={title}>{use(use(promise))}</p>

    const App = () =>
      use(active) && (
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      )

    const { act } = render(<App />)

    const element = screen.getByText("ready")

    expect(element).toHaveAttribute("title", "first")

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(element).not.toBeInTheDocument()

    await act(() => title.write("hidden"))

    expect(element).toHaveAttribute("title", "hidden")

    await act(async () => {
      pending.resolve("revealed")
      await pending.promise
    })

    expect(screen.getByText("revealed")).toBe(element)
    expect(element).toHaveAttribute("title", "hidden")

    await act(() => active.write(false))
    await act(() => title.write("ignored"))

    expect(element).not.toBeInTheDocument()
    expect(element).toHaveAttribute("title", "hidden")
  })
})
