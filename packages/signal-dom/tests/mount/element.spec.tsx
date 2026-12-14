import { Signal, untracked } from "@owanturist/signal"
import { mount, snapshot, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("replaces existing container children with empty root output", () => {
    const container = document.createElement("main")

    const App = () => null

    container.append(document.createElement("aside"))

    const { unmount } = render(<App />, { container })

    expect(screen.queryByRole("complementary")).toBeNull()
    expect(container).toHaveTextContent("")

    unmount()
  })
})

describe("update", () => {
  it("updates the DOM automatically in a microtask", async () => {
    const count = Signal(0)

    const App = () => use(count)

    const { container, unmount } = render(<App />)

    expect(container).toHaveTextContent("0")

    count.write(1)

    expect(container).toHaveTextContent("0")

    await Promise.resolve()

    expect(container).toHaveTextContent("1")

    unmount()
  })

  it("switches between empty, text, and element root output", async () => {
    const container = document.createElement("main")
    const mode = Signal(0)

    const App = () => (use(mode) === 0 ? null : use(mode) === 1 ? "hello" : <div>hello</div>)

    const { act, unmount } = render(<App />, { container })

    expect(container).toHaveTextContent("")

    await act(() => {
      mode.write(1)
    })

    expect(container).toHaveTextContent("hello")
    expect(screen.getByText("hello")).toBe(container)

    await act(() => {
      mode.write(2)
    })

    expect(screen.getByText("hello")).toHaveTextContent("hello")

    await act(() => {
      mode.write(0)
    })

    expect(container).toHaveTextContent("")
    expect(screen.queryByText("hello")).toBeNull()

    unmount()
  })
})

describe("commit-order", () => {
  it("runs child and parent effects after the entire DOM is connected", () => {
    const log: Array<string> = []

    const container = document.createElement("main")
    const parentRef = Signal<HTMLDivElement | null>(null)

    const Child = () => {
      useEffect(() => {
        const parent = untracked(parentRef)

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

    expect(container).toHaveTextContent("childsibling")
    expect(log).toStrictEqual(["true:childsibling", "childsibling"])

    unmount()
    container.remove()
  })

  it("runs effect re-runs after the updated DOM is committed", async () => {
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

    expect(container).toHaveTextContent("0")
    expect(log).toStrictEqual(["start:0:0"])

    await act(() => {
      count.write(1)
    })

    expect(container).toHaveTextContent("1")
    expect(log).toStrictEqual(["start:0:0", "stop:0", "start:1:1"])

    unmount()
  })

  it("waits for pending sibling renders before starting a newly active effect", async () => {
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

    expect(container).toHaveTextContent("closedold")
    expect(log).toStrictEqual([])

    await act(() => {
      active.write(true)
      label.write("new")
    })

    expect(container).toHaveTextContent("opennew")
    expect(log).toStrictEqual(["opennew"])

    unmount()
  })
})

describe("unmount", () => {
  it("allows repeated disposal without repeating cleanup", () => {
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

    expect(container).toHaveTextContent("hello")
    expect(log).toStrictEqual(["start"])

    unmount()

    expect(container.childNodes).toHaveLength(0)
    expect(log).toStrictEqual(["start", "stop"])

    unmount()

    expect(container.childNodes).toHaveLength(0)
    expect(log).toStrictEqual(["start", "stop"])
  })

  it("unmounts an existing root before mounting another in the same container", async () => {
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

    expect(container).toHaveTextContent("first:0")
    expect(log).toStrictEqual(["start:first"])

    count.write(1)

    const second = render(<App label="second" />, { container })

    expect(container).toHaveTextContent("second:1")
    expect(snapshot(first.root)).toBeNull()
    expect(log).toStrictEqual(["start:first", "stop:first", "start:second"])

    await first.act(() => {
      first.unmount()
    })
    await second.act(() => {
      count.write(2)
    })

    expect(container).toHaveTextContent("second:2")
    expect(log).toStrictEqual(["start:first", "stop:first", "start:second"])

    second.unmount()

    expect(container.childNodes).toHaveLength(0)
    expect(log).toStrictEqual(["start:first", "stop:first", "start:second", "stop:second"])
  })
})

describe("errors", () => {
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
    ).toThrow(new Error("render failed"))
    expect(container.childNodes).toHaveLength(0)
    expect(ref.read(monitor)).toBeNull()
    expect(log).toStrictEqual(["render"])

    count.write(1)
    await Promise.resolve()

    expect(container.childNodes).toHaveLength(0)
    expect(log).toStrictEqual(["render"])

    const { unmount } = render(<div>healthy</div>, { container })

    expect(container).toHaveTextContent("healthy")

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

    expect(() => mount(<App />, container)).toThrow(new Error("effect failed"))
    expect(container.childNodes).toHaveLength(0)
    expect(ref.read(monitor)).toBeNull()
    expect(log).toStrictEqual(["render", "effect:0"])

    count.write(1)
    await Promise.resolve()

    expect(log).toStrictEqual(["render", "effect:0"])
  })
})
