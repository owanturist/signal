import { Signal } from "@owanturist/signal"
import { act, keyed, lazy, mount, snapshot, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

describe("standalone-call", () => {
  it("disposes a headless root once and ignores later writes and queued work", async () => {
    const log: Array<string> = []

    const source = Signal(0)

    const Content = () => {
      const value = use(source)
      log.push(`render:${value}`)
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <p>{value}</p>
    }

    const root = mount(<Content />)

    expect(text(root)).toBe("0")
    expect(log).toStrictEqual(["render:0", "start"])

    source.write(1)
    root.unmount()

    expect(snapshot(root)).toBeNull()
    expect(log).toStrictEqual(["render:0", "start", "stop"])

    root.unmount()
    act(root, () => {
      source.write(2)
    })
    await Promise.resolve()

    expect(snapshot(root)).toBeNull()
    expect(log).toStrictEqual(["render:0", "start", "stop"])
  })
  it("discards this root's pending work without consuming another root's queue", async () => {
    const log: Array<string> = []

    const count = Signal(0)
    const source = Signal(0)

    const Counter = ({ label }: { label: string }) => {
      const value = use(count)

      log.push(`render:${label}:${value}`)
      useEffect(() => {
        const current = use(source)

        log.push(`start:${label}:${current}`)

        return () => {
          log.push(`stop:${label}:${current}`)
        }
      }, [label])

      return <div>{value}</div>
    }

    const first = mount(<Counter label="first" />)

    expect(text(first)).toBe("0")
    expect(log).toStrictEqual(["render:first:0", "start:first:0"])

    const second = mount(<Counter label="second" />)

    expect(text(second)).toBe("0")
    expect(log).toStrictEqual([
      "render:first:0",
      "start:first:0",
      "render:second:0",
      "start:second:0",
    ])

    log.length = 0
    act(first, () => {
      count.write(1)
      source.write(1)
      first.unmount()
    })

    expect(snapshot(first)).toBeNull()
    expect(text(second)).toBe("0")
    expect(log).toStrictEqual(["stop:first:0"])

    act(second, () => undefined)

    expect(text(second)).toBe("1")
    expect(log).toStrictEqual([
      "stop:first:0",
      "render:second:1",
      "stop:second:0",
      "start:second:1",
    ])

    // already queued microtasks must not revive an unmounted root or repeat flushed work
    await Promise.resolve()

    expect(snapshot(first)).toBeNull()
    expect(text(second)).toBe("1")
    expect(log).toStrictEqual([
      "stop:first:0",
      "render:second:1",
      "stop:second:0",
      "start:second:1",
    ])

    second.unmount()
  })
})

describe("component-render", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const target = mount(<p>target</p>)

    const App = () => {
      target.unmount()
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "unmount" while rendering.'))
    expect(text(target)).toBe("target")
    target.unmount()
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const target = mount(<p>target</p>)

    const App = () => {
      use(() => {
        target.unmount()
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "unmount" while rendering.'))
    expect(text(target)).toBe("target")
    target.unmount()
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const target = mount(<p>target</p>)

    const App = () => {
      useRef(() => {
        target.unmount()
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "unmount" while rendering.'))
    expect(text(target)).toBe("target")
    target.unmount()
  })
})

describe("keyed-callback", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const target = mount(<p>target</p>)

    const App = () => {
      keyed("work", () => {
        target.unmount()
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "unmount" while rendering.'))
    expect(text(target)).toBe("target")
    target.unmount()
  })
})

describe("readable-read", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const target = mount(<p>target</p>)

    const App = () => {
      use({
        read() {
          target.unmount()
          return null
        },
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "unmount" while rendering.'))
    expect(text(target)).toBe("target")
    target.unmount()
  })
})

describe("lazy-loader", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const target = mount(<p>target</p>)

    const App = lazy(() => {
      target.unmount()
      return Promise.resolve({ default: () => null })
    })

    expect(() => render(<App />)).toThrow(new Error('Cannot call "unmount" while rendering.'))
    expect(text(target)).toBe("target")
    target.unmount()
  })
})

describe("render-callback-prop", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const target = mount(<p>target</p>)

    const Child = ({ run }: { run: () => void }) => {
      run()
      return null
    }

    const App = () => (
      <Child
        run={() => {
          target.unmount()
        }}
      />
    )

    expect(() => render(<App />)).toThrow(new Error('Cannot call "unmount" while rendering.'))
    expect(text(target)).toBe("target")
    target.unmount()
  })
})

describe("effect-callback", () => {
  it("cleans a listener that unmounts its own root before returning", () => {
    const log: Array<string> = []

    const active = Signal(false)

    const App = () => {
      if (use(active)) {
        useEffect(() => {
          log.push("start")
          unmount()

          return () => {
            log.push("stop")
          }
        }, [])
      }

      return <p>content</p>
    }

    const { act, root, unmount } = render(<App />)

    expect(screen.getByText("content")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    act(() => active.write(true))

    expect(snapshot(root)).toBeNull()
    expect(log).toStrictEqual(["start", "stop"])

    unmount()

    expect(log).toStrictEqual(["start", "stop"])
  })

  it("disposes a selected independent root", () => {
    const target = mount(<p>target</p>)

    const App = () => {
      useEffect(() => {
        target.unmount()
      }, [])
      return <p>outer</p>
    }

    expect(text(target)).toBe("target")

    const { unmount } = render(<App />)

    expect(screen.getByText("outer")).toBeInTheDocument()
    expect(text(target)).toBe("")

    unmount()

    expect(text(target)).toBe("")
  })
})

describe("effect-cleanup", () => {
  it("skips the replacement listener when cleanup unmounts its own root", () => {
    const log: Array<string> = []

    const source = Signal(0)

    const App = () => {
      const value = use(source)

      useEffect(() => {
        log.push(`start:${value}`)

        return () => {
          log.push(`stop:${value}`)
          unmount()
        }
      }, [value])

      return <p>{value}</p>
    }

    const { act, root, unmount } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual(["start:0"])

    act(() => source.write(1))

    expect(snapshot(root)).toBeNull()
    expect(log).toStrictEqual(["start:0", "stop:0"])

    unmount()

    expect(log).toStrictEqual(["start:0", "stop:0"])
  })

  it("disposes a selected independent root", () => {
    const target = mount(<p>target</p>)

    const App = () => {
      useEffect(
        () => () => {
          target.unmount()
        },
        [],
      )
      return <p>outer</p>
    }

    expect(text(target)).toBe("target")

    const { unmount } = render(<App />)

    expect(screen.getByText("outer")).toBeInTheDocument()
    expect(text(target)).toBe("target")

    unmount()

    expect(text(target)).toBe("")
  })
})

describe("dom-ref-callback", () => {
  it("disposes a selected independent root", () => {
    const target = mount(<p>target</p>)

    const App = () => (
      <p
        ref={() => {
          target.unmount()
        }}
      >
        outer
      </p>
    )

    expect(text(target)).toBe("target")

    const { unmount } = render(<App />)

    expect(screen.getByText("outer")).toBeInTheDocument()
    expect(text(target)).toBe("")

    unmount()

    expect(text(target)).toBe("")
  })
})

describe("event-handler", () => {
  it("disconnects refs before effects when the dispatching root unmounts itself", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

    const App = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
        },
        [],
      )
      return (
        <button
          type="button"
          ref={(node) => {
            log.push(node === null ? "detach" : "attach")
          }}
          onClick={() => {
            unmount()
            log.push("returned")
          }}
        >
          close
        </button>
      )
    }

    const { unmount } = render(<App />)

    expect(screen.getByRole("button", { name: "close" })).toBeInTheDocument()
    expect(log).toStrictEqual(["attach"])

    const button = screen.getByRole("button", { name: "close" })
    await user.click(button)

    expect(screen.queryByRole("button", { name: "close" })).not.toBeInTheDocument()
    expect(log).toStrictEqual(["attach", "detach", "cleanup", "returned"])

    // Dispatch directly to the detached node to verify its listener was removed.
    button.click()

    expect(log).toStrictEqual(["attach", "detach", "cleanup", "returned"])
  })
})
