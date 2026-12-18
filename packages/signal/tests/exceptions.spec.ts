import type { Monitor } from "../src"

/**
 * The core keeps global state (the emit queue and the implicit monitor), so a single
 * unhandled exception used to break every later test in the same file.
 * Each test gets a fresh module instance to keep the failures local.
 */
let lib: typeof import("../src")

beforeEach(async (context) => {
  vi.resetModules()
  lib = await import("../src")
  // the monitor from the setup file belongs to another module instance
  context.monitor = lib.untracked((monitor) => monitor)
})

describe("an exception thrown by the caller's own callback", () => {
  it.each<[string, (error: Error) => void]>([
    [
      "batch",
      (error) => {
        lib.batch(() => {
          throw error
        })
      },
    ],
    [
      "untracked",
      (error) => {
        lib.untracked(() => {
          throw error
        })
      },
    ],
    [
      "write transform",
      (error) => {
        lib.Signal(0).write(() => {
          throw error
        })
      },
    ],
  ])("rethrows from %s without breaking unrelated effects", (_, execute) => {
    const { Signal, effect } = lib
    const error = new Error("boom")
    const other = Signal(0)
    const spy = vi.fn()

    effect((monitor) => {
      spy(other.read(monitor))
    })
    spy.mockClear()

    expect(() => {
      execute(error)
    }).toThrow(error)

    expect(spy).not.toHaveBeenCalled()
    other.write(1)
    expect(spy).toHaveBeenCalledExactlyOnceWith(1)
  })

  it("keeps the writes made before the exception and runs their effects", ({ monitor }) => {
    const { Signal, batch, effect } = lib
    const error = new Error("boom")
    const signal = Signal(0)
    const spy = vi.fn()

    effect((monitor) => {
      spy(signal.read(monitor))
    })
    spy.mockClear()

    expect(() => {
      batch(() => {
        signal.write(1)
        throw error
      })
    }).toThrow(error)

    expect(signal.read(monitor)).toBe(1)
    expect(spy).toHaveBeenCalledExactlyOnceWith(1)
  })

  it("takes precedence over the exceptions thrown by effects", () => {
    const { Signal, batch, effect } = lib
    const batchError = new Error("batch")
    const signal = Signal(0)
    const spy = vi.fn()

    effect((monitor) => {
      spy(signal.read(monitor))

      if (signal.read(monitor) > 0) {
        throw new Error("effect")
      }
    })
    spy.mockClear()

    expect(() => {
      batch(() => {
        signal.write(1)
        throw batchError
      })
    }).toThrow(batchError)

    expect(spy).toHaveBeenCalledExactlyOnceWith(1)
  })
})

describe("an exception thrown by an effect", () => {
  it("does not starve the sibling effects", () => {
    const { Signal, effect } = lib
    const signal = Signal(0)
    const sibling = vi.fn()

    effect((monitor) => {
      if (signal.read(monitor) === 1) {
        throw new Error("boom")
      }
    })
    effect((monitor) => {
      sibling(signal.read(monitor))
    })
    sibling.mockClear()

    expect(() => {
      signal.write(1)
    }).toThrow("boom")
    expect(sibling).toHaveBeenCalledExactlyOnceWith(1)
    sibling.mockClear()

    signal.write(2)
    expect(sibling).toHaveBeenCalledExactlyOnceWith(2)
  })

  it("rethrows the first exception when several effects throw", () => {
    const { Signal, effect } = lib
    const first = new Error("first")
    const second = new Error("second")
    const signal = Signal(0)
    const spy = vi.fn()

    for (const error of [first, second]) {
      effect((monitor) => {
        spy(signal.read(monitor))

        if (signal.read(monitor) > 0) {
          throw error
        }
      })
    }
    spy.mockClear()

    expect(() => {
      signal.write(1)
    }).toThrow(first)
    expect(spy).toHaveBeenCalledTimes(2)
    expect(spy).toHaveBeenNthCalledWith(1, 1)
    expect(spy).toHaveBeenNthCalledWith(2, 1)
  })

  it("rethrows an exception that is not an Error", () => {
    const { Signal, effect } = lib
    const signal = Signal(0)
    const sibling = vi.fn()
    const caught = vi.fn()

    effect((monitor) => {
      if (signal.read(monitor) > 0) {
        // biome-ignore lint/style/useThrowOnlyError: anything can be thrown, including undefined
        throw undefined
      }
    })
    effect((monitor) => {
      sibling(signal.read(monitor))
    })
    sibling.mockClear()

    try {
      signal.write(1)
    } catch (error) {
      caught(error)
    }

    expect(caught).toHaveBeenCalledExactlyOnceWith(undefined)
    expect(sibling).toHaveBeenCalledExactlyOnceWith(1)
  })

  it("still runs the effects scheduled by the throwing effect", () => {
    const { Signal, effect } = lib
    const source = Signal(0)
    const target = Signal(0)
    const spy = vi.fn()

    effect((monitor) => {
      const value = source.read(monitor)

      target.write(value)

      if (value > 0) {
        throw new Error("boom")
      }
    })
    effect((monitor) => {
      spy(target.read(monitor))
    })
    spy.mockClear()

    expect(() => {
      source.write(1)
    }).toThrow("boom")
    expect(spy).toHaveBeenCalledExactlyOnceWith(1)
  })

  it.each([
    [
      "the initial run",
      () => {
        lib.effect(() => {
          throw new Error("boom")
        })
      },
    ],
    [
      "a re-run",
      () => {
        const signal = lib.Signal(0)

        lib.effect((monitor) => {
          if (signal.read(monitor) > 0) {
            throw new Error("boom")
          }
        })
        signal.write(1)
      },
    ],
  ])("does not leak its monitor as the implicit one on %s", (_, start) => {
    const { Signal } = lib
    const other = Signal(0)

    expect(() => {
      start()
    }).toThrow("boom")

    // the implicit reads outside of any effect must stay untracked
    expect(String(other)).toBe("0")
    expect(JSON.stringify({ other })).toBe('{"other":0}')
    expect(other).toHaveEmittersSize(0)
  })
})

describe("an exception thrown by a derived getter", () => {
  it("recovers on the next valid write", ({ monitor }) => {
    const { Signal, effect } = lib
    const text = Signal('{"a":1}')
    const parsed = Signal((monitor): unknown => JSON.parse(text.read(monitor)))
    const spy = vi.fn()

    effect((monitor) => {
      spy(parsed.read(monitor))
    })
    spy.mockClear()

    // the effect re-runs, reads the derived and throws
    expect(() => {
      text.write("{")
    }).toThrow(SyntaxError)
    expect(spy).not.toHaveBeenCalled()
    expect(() => parsed.read(monitor)).toThrow(SyntaxError)

    text.write('{"a":2}')
    expect(spy).toHaveBeenCalledExactlyOnceWith({ a: 2 })
    expect(parsed.read(monitor)).toStrictEqual({ a: 2 })
  })

  it("rethrows on every read until the sources recover", ({ monitor }) => {
    const { Signal, effect } = lib
    const text = Signal('{"a":1}')
    const parsed = Signal((monitor): unknown => JSON.parse(text.read(monitor)))
    const spy = vi.fn()

    effect((monitor) => {
      spy(parsed.read(monitor))
    })
    spy.mockClear()

    expect(() => {
      text.write("{")
    }).toThrow(SyntaxError)

    // the derived does not cache the exception nor fall back to the value it had before
    expect(() => parsed.read(monitor)).toThrow(SyntaxError)
    expect(() => parsed.read(monitor)).toThrow(SyntaxError)

    expect(spy).not.toHaveBeenCalled()
    text.write('{"a":2}')
    expect(spy).toHaveBeenCalledExactlyOnceWith({ a: 2 })
    expect(parsed.read(monitor)).toStrictEqual({ a: 2 })
  })

  it("notifies the readers when it recovers to the value it had before the exception", ({
    monitor,
  }) => {
    const { Signal, effect } = lib
    const text = Signal("1")
    const parsed = Signal((monitor): unknown => JSON.parse(text.read(monitor)))
    const spy = vi.fn()

    effect((monitor) => {
      spy(parsed.read(monitor))
    })
    spy.mockClear()

    expect(() => {
      text.write("{")
    }).toThrow(SyntaxError)

    expect(spy).not.toHaveBeenCalled()
    // a different source value, but the same derived value as before the exception
    text.write(" 1")
    expect(spy).toHaveBeenCalledExactlyOnceWith(1)
    expect(parsed.read(monitor)).toBe(1)
  })

  it("surfaces only to the readers of the derived", ({ monitor }) => {
    const { Signal, batch, effect } = lib
    const text = Signal('{"a":1}')
    const parsed = Signal((monitor): unknown => JSON.parse(text.read(monitor)))
    const showParsed = Signal(true)
    const spy = vi.fn()

    effect((monitor) => {
      spy(showParsed.read(monitor) ? parsed.read(monitor) : text.read(monitor))
    })
    spy.mockClear()

    // the effect stops reading the derived in the same batch that breaks it
    expect(() => {
      batch(() => {
        showParsed.write(false)
        text.write("{")
      })
    }).not.toThrow()
    expect(spy).toHaveBeenCalledExactlyOnceWith("{")
    expect(() => parsed.read(monitor)).toThrow(SyntaxError)
  })

  it("does not starve the effects of the same source", () => {
    const { Signal, effect } = lib
    const text = Signal('{"a":1}')
    const parsed = Signal((monitor): unknown => JSON.parse(text.read(monitor)))
    const spy = vi.fn()

    // subscribes the derived to the source before the sibling effect
    effect((monitor) => {
      parsed.read(monitor)
    })
    effect((monitor) => {
      spy(text.read(monitor))
    })
    spy.mockClear()

    expect(() => {
      text.write("{")
    }).toThrow(SyntaxError)
    expect(spy).toHaveBeenCalledExactlyOnceWith("{")
  })

  it("contains the exception of a read that is torn during propagation", ({ monitor }) => {
    const { Signal, effect } = lib
    const list = Signal([1, 2, 3])
    const length = Signal((monitor) => list.read(monitor).length)
    const lengthSpy = vi.fn()
    const last = Signal((monitor) => {
      const items = list.read(monitor)
      const size = length.read(monitor)

      lengthSpy(size)

      const item = items[size - 1]

      // a consistent read never throws: the length always matches the list
      if (item === undefined) {
        throw new RangeError("the length does not match the list")
      }

      return item
    })
    const spy = vi.fn()

    effect((monitor) => {
      spy(last.read(monitor))
    })
    spy.mockClear()
    lengthSpy.mockClear()

    /**
     * The propagation is not glitch-free: comparing its value, the derived might read
     * the fresh list but the length before it updates, and throw. The exception is contained,
     * so the effect re-reads the derived once the length is fresh.
     */
    expect(() => {
      list.write([7])
    }).not.toThrow()
    // the comparison reads the stale length and throws, then the effect reads the fresh one
    expect(lengthSpy).toHaveBeenCalledTimes(2)
    expect(lengthSpy).toHaveBeenNthCalledWith(1, 3)
    expect(lengthSpy).toHaveBeenNthCalledWith(2, 1)
    expect(spy).toHaveBeenCalledExactlyOnceWith(7)
    expect(last.read(monitor)).toBe(7)
  })

  it("notifies the readers when it throws while subscribing back to the sources", () => {
    const { Signal, effect } = lib
    const source = Signal(1)
    const isPositive = (monitor: Monitor) => source.read(monitor) > 0
    const getter = vi.fn(isPositive)
    const positive = Signal(getter)
    const spy = vi.fn()

    effect((monitor) => {
      spy(positive.read(monitor))
    })
    spy.mockClear()
    getter.mockClear()

    // the comparison run sees the same value, and then the run subscribing back throws
    getter.mockImplementationOnce(isPositive).mockImplementationOnce(() => {
      throw new Error("flaky")
    })
    expect(() => {
      source.write(2)
    }).not.toThrow()
    // the comparison, the subscribing back, and the effect's re-read
    expect(getter).toHaveBeenCalledTimes(3)
    expect(spy).toHaveBeenCalledExactlyOnceWith(true)
    spy.mockClear()

    // the derived and the effect are still subscribed
    source.write(-1)
    expect(spy).toHaveBeenCalledExactlyOnceWith(false)
  })
})

describe("an exception thrown by a derived equals", () => {
  it("surfaces from the write after the readers and the sibling effects run", ({ monitor }) => {
    const { Signal, effect } = lib
    const error = new Error("equals")
    const source = Signal(1)
    const derived = Signal((monitor) => source.read(monitor), {
      equals: (left, right) => {
        if (right < 0) {
          throw error
        }

        return left === right
      },
    })
    const spy = vi.fn()
    const sibling = vi.fn()

    effect((monitor) => {
      spy(derived.read(monitor))
    })
    // subscribes to the source after the derived
    effect((monitor) => {
      sibling(source.read(monitor))
    })
    spy.mockClear()
    sibling.mockClear()

    expect(() => {
      source.write(-1)
    }).toThrow(error)
    expect(spy).toHaveBeenCalledExactlyOnceWith(-1)
    expect(sibling).toHaveBeenCalledExactlyOnceWith(-1)
    expect(derived.read(monitor)).toBe(-1)
    spy.mockClear()
    sibling.mockClear()

    source.write(2)
    expect(spy).toHaveBeenCalledExactlyOnceWith(2)
    expect(sibling).toHaveBeenCalledExactlyOnceWith(2)
  })
})
