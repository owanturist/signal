import { Signal } from "@owanturist/signal"
import {
  type Container,
  type NativeElement,
  type Node,
  type Root,
  act,
  keyed,
  lazy,
  mount,
  snapshot,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "./helpers"

describe("effect-callback", () => {
  it("restores the enclosing effect's tracking after mounting a nested root", () => {
    const log: Array<string> = []

    const inner = Signal(0)
    const outer = Signal(10)

    const Inner = () => {
      log.push(`inner:${use(inner)}`)

      return null
    }

    const App = () => {
      log.push("render")
      useEffect(() => {
        const nested = mount(<Inner />)

        log.push(`outer:${use(outer)}`)

        return () => nested.unmount()
      }, [])

      return null
    }

    const root = mount(<App />)

    expect(log).toStrictEqual(["render", "inner:0", "outer:10"])

    act(root, () => {
      outer.write(11)
    })

    expect(log).toStrictEqual(["render", "inner:0", "outer:10", "inner:0", "outer:11"])

    root.unmount()
  })
})

describe("component-render", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const App = () => {
      mount(<p>nested</p>)
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "mount" while rendering.'))
  })
})

describe("use-reader-callback (use(reader))", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const App = () => {
      use(() => {
        mount(<p>nested</p>)
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "mount" while rendering.'))
  })
})

describe("use-ref-initializer (useRef(init))", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const App = () => {
      useRef(() => {
        mount(<p>nested</p>)
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "mount" while rendering.'))
  })
})

describe("keyed-callback", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const App = () => {
      keyed("work", () => {
        mount(<p>nested</p>)
        return null
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "mount" while rendering.'))
  })
})

describe("readable-read", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const App = () => {
      use({
        read() {
          mount(<p>nested</p>)
          return null
        },
      })
      return null
    }

    expect(() => render(<App />)).toThrow(new Error('Cannot call "mount" while rendering.'))
  })
})

describe("lazy-loader", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const App = lazy(() => {
      mount(<p>nested</p>)
      return Promise.resolve({ default: () => null })
    })

    expect(() => render(<App />)).toThrow(new Error('Cannot call "mount" while rendering.'))
  })
})

describe("render-callback-prop", () => {
  it("rejects root lifecycle work during render before running it", () => {
    const Child = ({ run }: { run: () => void }) => {
      run()
      return null
    }

    const App = () => (
      <Child
        run={() => {
          mount(<p>nested</p>)
        }}
      />
    )

    expect(() => render(<App />)).toThrow(new Error('Cannot call "mount" while rendering.'))
  })
})

describe("effect-cleanup", () => {
  it("creates a caller-owned independent root", () => {
    let nested: Root | undefined

    const App = () => {
      useEffect(
        () => () => {
          nested = mount(<p>nested</p>)
        },
        [],
      )
      return <p>outer</p>
    }

    const { unmount } = render(<App />)

    expect(screen.getByText("outer")).toBeInTheDocument()
    expect(nested).toBeUndefined()

    unmount()

    expect(nested).toBeDefined()
    expect(text(nested!)).toBe("nested")
    unmount()
    expect(text(nested!)).toBe("nested")
    nested?.unmount()
  })
})

describe("dom-ref-callback", () => {
  it("creates a caller-owned independent root", () => {
    let nested: Root | undefined

    const App = () => (
      <p
        ref={(node) => {
          if (node !== null) {
            nested = mount(<p>nested</p>)
          }
        }}
      >
        outer
      </p>
    )

    const { unmount } = render(<App />)

    expect(screen.getByText("outer")).toBeInTheDocument()

    expect(nested).toBeDefined()
    expect(text(nested!)).toBe("nested")
    unmount()
    expect(text(nested!)).toBe("nested")
    nested?.unmount()
  })
})

describe("event-handler", () => {
  it("creates a caller-owned independent root", async () => {
    const user = userEvent.setup()
    let nested: Root | undefined

    const App = () => (
      <button
        type="button"
        onClick={() => {
          nested = mount(<p>nested</p>)
        }}
      >
        open
      </button>
    )

    const { unmount } = render(<App />)

    expect(screen.getByText("open")).toBeInTheDocument()
    expect(nested).toBeUndefined()

    await user.click(screen.getByRole("button", { name: "open" }))

    expect(nested).toBeDefined()
    expect(text(nested!)).toBe("nested")
    unmount()
    expect(text(nested!)).toBe("nested")
    nested?.unmount()
  })
})

describe("standalone-call", () => {
  it("does not settle work belonging to a root created by another root's action", () => {
    const log: Array<string> = []

    const value = Signal(0)
    const Child = () => <p>{use(value)}</p>
    const outer = mount(null)
    let nested: Root | undefined

    expect(text(outer)).toBe("")
    expect(log).toStrictEqual([])

    act(outer, () => {
      nested = mount(<Child />)
      log.push(text(nested))
      value.write(1)
    })

    expect(log).toStrictEqual(["0"])
    expect(text(nested!)).toBe("0")
    expect(nested).toBeDefined()
    act(nested!, () => undefined)
    expect(text(nested!)).toBe("1")
    nested?.unmount()
    outer.unmount()
  })
})

describe("public-types", () => {
  it("accepts DOM elements and fragments as containers without accepting render descriptions", () => {
    expectTypeOf<HTMLElement>().toExtend<Container>()
    expectTypeOf<SVGElement>().toExtend<Container>()
    expectTypeOf<DocumentFragment>().toExtend<Container>()
    expectTypeOf<ShadowRoot>().toExtend<Container>()
    expectTypeOf<Document>().not.toExtend<Container>()
    expectTypeOf<Text>().not.toExtend<Container>()
    expectTypeOf<NativeElement>().not.toExtend<Container>()
    expectTypeOf(mount).parameters.toEqualTypeOf<[node: Node, container?: Container]>()
  })

  it("returns a root handle shared by disposal, actions, and snapshots", () => {
    expectTypeOf(mount).returns.toEqualTypeOf<Root>()
    expectTypeOf<Root["unmount"]>().toEqualTypeOf<() => void>()
    expectTypeOf(act).parameter(0).toEqualTypeOf<Root>()
    expectTypeOf(snapshot).parameter(0).toEqualTypeOf<Root>()
    expectTypeOf<{ unmount: () => void }>().not.toExtend<Root>()
    expectTypeOf<Extract<keyof Root, "flush" | "snapshot" | "act">>().toEqualTypeOf<never>()
  })
})
