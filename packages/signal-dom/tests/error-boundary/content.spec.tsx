import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("shows the fallback without committing sibling DOM, refs, or effects", ({ monitor }) => {
    const log: Array<string> = []

    const element = Signal<Element | null>(null)

    const Sibling = () => {
      useEffect(() => {
        log.push("start")
      }, [])

      return <p ref={element}>sibling</p>
    }

    const Broken = () => {
      throw new Error("render failed")
    }

    const { container } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Sibling />
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(container).not.toHaveTextContent("sibling")
    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([])
  })
})

describe("update", () => {
  it("retries failed content when its parent supplies changed props", () => {
    const log: Array<string> = []

    const version = Signal(0)

    const Content = ({ value }: { value: number }) => {
      log.push(`render:${value}`)

      if (value === 0) {
        throw new Error("failed")
      }

      useEffect(() => {
        log.push("start")
      }, [])

      return <p>ready</p>
    }

    const App = () => {
      const value = use(version)

      return (
        <ErrorBoundary fallback={<p>failed</p>}>
          <Content value={value} />
        </ErrorBoundary>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0"])

    act(() => {
      version.write(1)
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0", "render:1", "start"])
  })

  it("retries failed-render dependencies and starts effects only on recovery", () => {
    const log: Array<string> = []

    const name = Signal("")

    const Content = () => {
      const value = use(name)

      log.push(`render:${value}`)

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      if (value === "") {
        throw new Error("name required")
      }

      return <h1>{value}</h1>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    act(() => {
      name.write("Alice")
    })

    expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice", "start"])

    act(() => {
      name.write("")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice", "start", "render:", "stop"])

    act(() => {
      name.write("Bob")
    })

    expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
    expect(log).toStrictEqual([
      "render:",
      "render:Alice",
      "start",
      "render:",
      "stop",
      "render:Bob",
      "start",
    ])
  })

  it("replaces failed-render dependencies when a retry fails through a different branch", () => {
    const log: Array<string> = []

    const branch = Signal("first")
    const first = Signal("")
    const second = Signal("")

    const Content = () => {
      const key = use(branch)
      const value = use(key === "first" ? first : second)

      log.push(`${key}:${value}`)

      if (value === "") {
        throw new Error(`${key} missing`)
      }

      return <h1>{value}</h1>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:"])

    act(() => {
      branch.write("second")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:", "second:"])

    act(() => {
      first.write("Alice")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:", "second:"])

    act(() => {
      second.write("Bob")
    })

    expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
    expect(log).toStrictEqual(["first:", "second:", "second:Bob"])
  })
})

describe("errors", () => {
  it("shows the fallback and cleans up committed effects", () => {
    const log: Array<string> = []

    const broken = Signal(false)

    const Content = () => {
      if (use(broken)) {
        throw new Error("render failed")
      }

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])

    act(() => {
      broken.write(true)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])
  })
})

describe("unmount", () => {
  it("disconnects recovered content's effects and dependencies", () => {
    const log: Array<string> = []

    const name = Signal("")

    const Content = () => {
      const value = use(name)

      log.push(`render:${value}`)

      if (value === "") {
        throw new Error("name required")
      }

      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <h1>{value}</h1>
    }

    const { act, unmount } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    act(() => {
      name.write("Bob")
    })

    expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Bob", "start"])

    unmount()

    expect(log).toStrictEqual(["render:", "render:Bob", "start", "stop"])

    act(() => {
      name.write("Carol")
    })

    expect(log).toStrictEqual(["render:", "render:Bob", "start", "stop"])
  })

  it("clears the fallback when failed children are removed or replaced", () => {
    const log: Array<string> = []

    const mode = Signal<"broken" | "empty" | "ready">("broken")

    const Broken = () => {
      log.push("render")

      throw new Error("failed")
    }

    const Fallback = () => {
      useEffect(() => {
        log.push("start:fallback")

        return () => {
          log.push("stop:fallback")
        }
      }, [])

      return <p>failed</p>
    }

    const App = () => {
      const value = use(mode)

      return (
        <ErrorBoundary fallback={<Fallback />}>
          {value === "broken" ? <Broken /> : value === "ready" ? <h1>ready</h1> : null}
        </ErrorBoundary>
      )
    }

    const { act, container } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "start:fallback"])

    act(() => {
      mode.write("empty")
    })

    expect(container).toBeEmptyDOMElement()
    expect(log).toStrictEqual(["render", "start:fallback", "stop:fallback"])

    act(() => {
      mode.write("broken")
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([
      "render",
      "start:fallback",
      "stop:fallback",
      "render",
      "start:fallback",
    ])

    act(() => {
      mode.write("ready")
    })

    expect(screen.getByRole("heading", { name: "ready" })).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual([
      "render",
      "start:fallback",
      "stop:fallback",
      "render",
      "start:fallback",
      "stop:fallback",
    ])
  })
})
