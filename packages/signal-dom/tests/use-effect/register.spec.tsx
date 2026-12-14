import { Signal } from "@owanturist/signal"
import {
  ErrorBoundary,
  type Node,
  act,
  lazy,
  memo,
  mount,
  use,
  useEffect,
  useEvent,
  useMemo,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { Effect } from "../fixtures/uncompiled"
import { render, text } from "../helpers"

const USE_EFFECT_IN_EFFECT_LISTENER_ERROR = new Error(
  'Cannot call "useEffect" inside a "useEffect" listener.',
)
const USE_EFFECT_IN_EFFECT_CLEANUP_ERROR = new Error(
  'Cannot call "useEffect" inside a "useEffect" cleanup.',
)
const USE_EFFECT_IN_DOM_REF_ERROR = new Error(
  'Cannot call "useEffect" inside a DOM "ref" callback.',
)
const USE_EFFECT_IN_EVENT_HANDLER_ERROR = new Error(
  'Cannot call "useEffect" inside a JSX event handler.',
)
const USE_EFFECT_OUTSIDE_RENDER_ERROR = new Error(
  'Call "useEffect" only while a component renders.',
)
const UNCOMPILED_USE_EFFECT_ERROR = new Error(
  'The "useEffect" hook requires the signal-dom hooks compiler.',
)
const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["tests/use-effect/register.spec.tsx:382:9","effect"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)
const USE_EFFECT_IN_READER_ERROR = new Error(
  'Cannot call "useEffect" inside a "use" reader callback.',
)
const USE_EFFECT_IN_REF_INITIALIZER_ERROR = new Error(
  'Cannot call "useEffect" inside a "useRef" initializer.',
)
const USE_EFFECT_IN_MEMO_FACTORY_ERROR = new Error(
  'Cannot call "useEffect" inside a "useMemo" factory.',
)
const USE_EFFECT_IN_MEMO_COMPARATOR_ERROR = new Error(
  'Cannot call "useEffect" inside a "memo" comparator.',
)
const USE_EFFECT_IN_EVENT_CALLBACK_ERROR = new Error(
  'Cannot call "useEffect" inside a "useEvent" callback.',
)

describe("effect-callback", () => {
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(() => {
        log.push("effect")
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
        expect(() => useEffect(() => undefined, [])).toThrow(USE_EFFECT_IN_EFFECT_LISTENER_ERROR)
      }, [])

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual(["effect"])
  })
})

describe("effect-cleanup", () => {
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(
        () => () => {
          log.push("cleanup")
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          expect(() => useEffect(() => undefined, [])).toThrow(USE_EFFECT_IN_EFFECT_CLEANUP_ERROR)
        },
        [],
      )

      return null
    }

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual([])

    unmount()

    expect(log).toStrictEqual(["cleanup"])
  })
})

describe("dom-ref-callback", () => {
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    const Content = () => (
      <p
        ref={() => {
          log.push("ref")
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          expect(() => useEffect(() => undefined, [])).toThrow(USE_EFFECT_IN_DOM_REF_ERROR)
        }}
      />
    )

    const { unmount } = render(<Content />)

    expect(log).toStrictEqual(["ref"])

    unmount()

    expect(log).toStrictEqual(["ref", "ref"])
  })
})

describe("event-handler", () => {
  it("rejects calls outside component rendering", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

    const Content = () => (
      <button
        type="button"
        onClick={() => {
          log.push("event")
          // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
          expect(() => useEffect(() => undefined, [])).toThrow(USE_EFFECT_IN_EVENT_HANDLER_ERROR)
        }}
      >
        Read
      </button>
    )

    render(<Content />)

    expect(log).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: "Read" }))

    expect(log).toStrictEqual(["event"])
  })
})

describe("timer-callback", () => {
  it("rejects calls outside component rendering", () => {
    const log: Array<string> = []

    vi.useFakeTimers()

    const Content = () => {
      setTimeout(() => {
        log.push("timer")
        expect(() => useEffect(() => undefined, [])).toThrow(USE_EFFECT_OUTSIDE_RENDER_ERROR)
      }, 0)

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    vi.runAllTimers()

    expect(log).toStrictEqual(["timer"])

    vi.useRealTimers()
  })
})

describe("promise-continuation", () => {
  it("rejects calls outside component rendering", async () => {
    const log: Array<string> = []

    let continuation = Promise.resolve()

    const Content = () => {
      continuation = Promise.resolve().then(() => {
        log.push("continuation")
        expect(() => useEffect(() => undefined, [])).toThrow(USE_EFFECT_OUTSIDE_RENDER_ERROR)
      })

      return null
    }

    render(<Content />)

    expect(log).toStrictEqual([])

    await continuation

    expect(log).toStrictEqual(["continuation"])
  })
})

describe("standalone-call", () => {
  it("rejects calls outside component rendering", () => {
    expect(() => useEffect(() => undefined, [])).toThrow(USE_EFFECT_OUTSIDE_RENDER_ERROR)
  })
})

describe("render-callback-prop", () => {
  it("owns the registered effect in the executing child", async () => {
    const log: Array<string> = []

    const visible = Signal(true)

    const Content = ({ renderContent }: { renderContent: () => Node }) => renderContent()

    const App = () =>
      use(visible) && (
        <Content
          renderContent={() => {
            useEffect(() => {
              log.push("start")

              return () => {
                log.push("stop")
              }
            }, [])

            return null
          }}
        />
      )

    const { act } = render(<App />)

    expect(log).toStrictEqual(["start"])

    await act(() => {
      visible.write(false)
    })

    expect(log).toStrictEqual(["start", "stop"])
  })
})

describe("without-compiler", () => {
  it("reports the compiler requirement", () => {
    expect(() => mount(<Effect />)).toThrow(UNCOMPILED_USE_EFFECT_ERROR)
  })
})

describe("if-else", () => {
  it("starts on activation, retains the active run, and restarts after cleanup", async () => {
    const log: Array<string> = []

    const active = Signal(false)
    const tick = Signal(0)

    const App = () => {
      use(tick)

      if (use(active)) {
        useEffect(() => {
          log.push("start")

          return () => {
            log.push("stop")
          }
        }, [])
      }

      return <div />
    }

    const root = mount(<App />)
    expect(log).toStrictEqual([])

    await act(root, () => {
      active.write(true)
    })
    expect(log).toStrictEqual(["start"])

    // a re-render that still takes the branch keeps the effect running
    await act(root, () => {
      tick.write(1)
    })
    expect(log).toStrictEqual(["start"])

    await act(root, () => {
      active.write(false)
    })
    expect(log).toStrictEqual(["start", "stop"])

    await act(root, () => {
      active.write(true)
    })
    expect(log).toStrictEqual(["start", "stop", "start"])
  })
})

describe("early-return", () => {
  it("cleans up when an early return skips it and starts fresh when called again", async () => {
    const log: Array<string> = []

    const active = Signal(false)
    const source = Signal(0)

    const App = () => {
      if (!use(active)) {
        return <div>closed</div>
      }

      useEffect(() => {
        const value = use(source)

        log.push(`start:${value}`)

        return () => {
          log.push(`stop:${value}`)
        }
      }, [])

      return <div>open</div>
    }

    const root = mount(<App />)

    expect(text(root)).toBe("closed")
    expect(log).toStrictEqual([])

    await act(root, () => {
      active.write(true)
    })
    expect(text(root)).toBe("open")
    expect(log).toStrictEqual(["start:0"])

    // no committed render skips the effect during a batched close/reopen
    await act(root, () => {
      active.write(false)
      active.write(true)
    })
    expect(text(root)).toBe("open")
    expect(log).toStrictEqual(["start:0"])

    await act(root, () => {
      active.write(false)
    })
    expect(text(root)).toBe("closed")
    expect(log).toStrictEqual(["start:0", "stop:0"])

    // cleanup also disconnects the effect's signal subscriptions
    await act(root, () => {
      source.write(1)
    })
    expect(text(root)).toBe("closed")
    expect(log).toStrictEqual(["start:0", "stop:0"])

    await act(root, () => {
      active.write(true)
    })
    expect(text(root)).toBe("open")
    expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

    root.unmount()
    expect(text(root)).toBe("")
    expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1"])
  })
})

describe("unkeyed-loop", () => {
  it("rejects duplicate call identities", () => {
    const App = () => {
      for (const _value of [1, 2]) {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Trigger a duplicate hook registration in an unkeyed loop.
        useEffect(() => undefined, [])
      }

      return <div />
    }

    expect(() => mount(<App />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
  })
})

describe("dependency-mode-change", () => {
  it("switches undefined dependencies to an array and back without changing identity", async () => {
    const log: Array<string> = []

    const arrayMode = Signal(false)
    const tick = Signal(0)

    const App = () => {
      const current = use(tick)
      const dependencies = use(arrayMode) ? [] : undefined
      useEffect(
        () => {
          log.push(`start:${current}`)
          return () => {
            log.push(`stop:${current}`)
          }
        },
        // biome-ignore lint/correctness/useExhaustiveDependencies: verifies dependency array reuse and mode changes
        dependencies,
      )
      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start:0"])

    await act(root, () => {
      arrayMode.write(true)
      tick.write(1)
    })

    expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

    await act(root, () => tick.write(2))

    expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

    await act(root, () => arrayMode.write(false))

    expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:2"])

    root.unmount()
  })

  it("cancels a pending mode-change rerun when a later render restores the last-run array", async () => {
    const log: Array<string> = []

    const arrayMode = Signal(true)

    const App = () => {
      const current = use(arrayMode)
      if (!current) {
        arrayMode.write(true)
      }
      const dependencies = current ? [] : undefined
      useEffect(
        () => {
          log.push("start")
          return () => {
            log.push("stop")
          }
        },
        // biome-ignore lint/correctness/useExhaustiveDependencies: verifies dependency array reuse and mode changes
        dependencies,
      )
      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["start"])

    await act(root, () => arrayMode.write(false))

    expect(log).toStrictEqual(["start"])

    root.unmount()
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("rejects registration before running the listener", () => {
    const listener = vi.fn()

    const App = () => {
      use(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a reader.
        useEffect(listener, [])
      })
      return null
    }

    expect(() => render(<App />)).toThrow(USE_EFFECT_IN_READER_ERROR)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe("readable-read", () => {
  it("rejects registration without a rendering component owner", () => {
    const log: Array<unknown> = []

    const title = {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: Exercise a forbidden hook call in the readable protocol.
      read() {
        useEffect(() => {
          log.push("start")
          return () => {
            log.push("stop")
          }
        }, [log.push])
        return "ready"
      },
    }

    expect(() =>
      render(
        <button type="button" title={title}>
          preview
        </button>,
      ),
    ).toThrow(USE_EFFECT_OUTSIDE_RENDER_ERROR)
    expect(log).toStrictEqual([])
  })

  it("rejects registration inside a signal read during component rendering", () => {
    const log: Array<unknown> = []

    const App = () => (
      <p>
        {use({
          // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: Exercise a forbidden hook call in the readable protocol.
          read() {
            log.push("read")
            useEffect(() => {
              log.push("start")
              return () => {
                log.push("stop")
              }
            }, [])
            return "ready"
          },
        })}
      </p>
    )

    expect(() => render(<App />)).toThrow(USE_EFFECT_OUTSIDE_RENDER_ERROR)
    expect(log).toStrictEqual(["read"])
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("rejects registration inside a retained initializer", () => {
    const log: Array<unknown> = []

    const App = () => {
      useRef(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify that this callback rejects hook registration.
        useEffect(() => {
          log.push("start")
          return () => {
            log.push("stop")
          }
        }, [])
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(USE_EFFECT_IN_REF_INITIALIZER_ERROR)
    expect(log).toStrictEqual([])
  })
})

describe("lazy-loader", () => {
  it("rejects registration without a rendering component owner", () => {
    const log: Array<unknown> = []

    const Content = lazy(() => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])
      return Promise.resolve({ default: () => null })
    })

    expect(() => render(<Content />)).toThrow(USE_EFFECT_OUTSIDE_RENDER_ERROR)
    expect(log).toStrictEqual([])
  })
})

describe("error-fallback-callback", () => {
  it("starts the fallback effect after commit and cleans it on recovery", async () => {
    const log: Array<string> = []

    const available = Signal(false)

    const Content = () => {
      if (!use(available)) {
        throw new Error("Failed.")
      }

      return <p>ready</p>
    }

    const { act } = render(
      <ErrorBoundary
        fallback={() => {
          useEffect(() => {
            expect(screen.getByRole("alert")).toHaveTextContent("fallback")
            log.push("start")

            return () => {
              log.push("cleanup")
            }
          }, [])

          return <p role="alert">fallback</p>
        }}
      >
        <Content />
      </ErrorBoundary>,
    )

    expect(log).toStrictEqual(["start"])

    await act(() => available.write(true))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "cleanup"])
  })
})

describe("use-memo-factory", () => {
  it("rejects nested registration", () => {
    const listener = vi.fn(() => undefined)

    const App = () => {
      useMemo(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a memo factory.
        useEffect(listener, [])
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_EFFECT_IN_MEMO_FACTORY_ERROR)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe("memo-comparator", () => {
  it("rejects before invoking the listener", async () => {
    const listener = vi.fn()
    const Child = memo(
      () => null,
      () => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection of hook registration in this callback.
        useEffect(listener, [])
        return true
      },
    )

    const { rerender } = render(<Child />)

    await expect(rerender(<Child />)).rejects.toThrow(USE_EFFECT_IN_MEMO_COMPARATOR_ERROR)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe("use-event-callback", () => {
  it("rejects registration in a committed event", () => {
    const work = vi.fn(() => undefined)

    const App = () => {
      const invoke = useEvent(() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Verify runtime rejection in a committed event.
        useEffect(work, [])
      })
      useEffect(() => {
        invoke()
      }, [])
      return null
    }

    expect(() => render(<App />)).toThrow(USE_EFFECT_IN_EVENT_CALLBACK_ERROR)
    expect(work).not.toHaveBeenCalled()
  })
})
