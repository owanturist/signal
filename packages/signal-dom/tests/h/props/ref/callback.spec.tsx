import { Signal } from "@owanturist/signal"
import { type Ref, type RefCallback, h, keyed, mount, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

declare module "@owanturist/signal-dom/jsx-runtime" {
  // biome-ignore lint/style/noNamespace: TypeScript augments the JSX namespace for custom intrinsic elements
  namespace JSX {
    interface IntrinsicElements {
      "contract-input": { readonly label: string; readonly ref?: Ref<HTMLInputElement> }
    }
  }
}

describe("attach", () => {
  it("calls the ref with the connected element before effects", () => {
    const log: Array<unknown> = []

    const App = () => {
      useEffect(() => {
        log.push("effect")
      }, [])

      return (
        <button
          type="button"
          ref={(element) => {
            log.push(element, element?.isConnected ?? false)
          }}
        >
          ready
        </button>
      )
    }

    render(<App />)

    const element = screen.getByRole("button", { name: "ready" })

    expect(log).toStrictEqual([element, true, "effect"])
  })
})

describe("stable-update", () => {
  it("does not call stable refs again when keyed nodes move", async () => {
    const log: Array<unknown> = []

    const reversed = Signal(false)
    const first = (element: Element | null) => {
      log.push(["first", element])
    }
    const second = (element: Element | null) => {
      log.push(["second", element])
    }

    const App = () => (
      <div>
        {use(reversed)
          ? [
              keyed("second", () => (
                <button type="button" ref={second}>
                  second
                </button>
              )),
              keyed("first", () => (
                <button type="button" ref={first}>
                  first
                </button>
              )),
            ]
          : [
              keyed("first", () => (
                <button type="button" ref={first}>
                  first
                </button>
              )),
              keyed("second", () => (
                <button type="button" ref={second}>
                  second
                </button>
              )),
            ]}
      </div>
    )

    const { act } = render(<App />)

    const firstElement = screen.getByRole("button", { name: "first" })
    const secondElement = screen.getByRole("button", { name: "second" })

    expect(log).toStrictEqual([
      ["first", firstElement],
      ["second", secondElement],
    ])

    await act(() => reversed.write(true))

    expect(screen.getAllByRole("button")).toStrictEqual([secondElement, firstElement])
    expect(log).toStrictEqual([
      ["first", firstElement],
      ["second", secondElement],
    ])
  })

  it("does not call an unchanged ref again when the element rerenders", async () => {
    const log: Array<HTMLButtonElement | null> = []

    const tick = Signal(0)
    const ref: RefCallback<HTMLButtonElement> = (element) => {
      log.push(element)
    }

    const App = () => {
      use(tick)

      return (
        <button type="button" ref={ref}>
          ready
        </button>
      )
    }

    const { act } = render(<App />)
    const element = screen.getByRole("button", { name: "ready" })

    expect(log).toStrictEqual([element])

    await act(() => {
      tick.write(1)
    })

    expect(screen.getByRole("button", { name: "ready" })).toBe(element)
    expect(log).toStrictEqual([element])
  })
})

describe("replacement", () => {
  it("clears replaced and removed callbacks while retaining the element", async () => {
    const log: Array<readonly [string, HTMLParagraphElement | null]> = []

    const selected = Signal(0)
    const refs = [
      (element: HTMLParagraphElement | null) => {
        log.push(["first", element])
      },
      (element: HTMLParagraphElement | null) => {
        log.push(["second", element])
      },
      undefined,
    ] as const

    const App = () => <p ref={refs[use(selected)]}>ready</p>

    const { act, unmount } = render(<App />)

    const element = screen.getByText<HTMLParagraphElement>("ready")

    expect(log).toStrictEqual([["first", element]])

    await act(() => {
      selected.write(1)
    })

    expect(screen.getByText("ready")).toBe(element)
    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
      ["second", element],
    ])

    await act(() => {
      selected.write(2)
    })

    expect(screen.getByText("ready")).toBe(element)
    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
      ["second", element],
      ["second", null],
    ])

    unmount()

    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
      ["second", element],
      ["second", null],
    ])
  })

  it("clears the previous signal and attaches to the retained element", async ({ monitor }) => {
    const log: Array<HTMLDivElement | null> = []

    const element = Signal<HTMLDivElement | null>(null)
    const active = Signal(true)
    const callback = (value: HTMLDivElement | null) => {
      log.push(value)
    }

    const App = () => <div ref={use(active) ? element : callback}>ready</div>

    const { act, unmount } = render(<App />)

    const node = screen.getByText("ready")

    expect(element.read(monitor)).toBe(node)
    expect(log).toStrictEqual([])

    await act(() => {
      active.write(false)
    })

    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([node])

    unmount()

    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([node, null])
  })
})

describe("unmount", () => {
  it("calls the ref with null before cleaning up effects", () => {
    const log: Array<unknown> = []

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
          ref={(element) => {
            log.push(element, element?.isConnected ?? false)
          }}
        >
          ready
        </button>
      )
    }

    const { unmount } = render(<App />)
    const element = screen.getByRole("button", { name: "ready" })

    expect(log).toStrictEqual([element, true])

    unmount()

    expect(log).toStrictEqual([element, true, null, false, "cleanup"])
  })
})

describe("forwarding", () => {
  it("receives the forwarded element on attach and null on unmount", () => {
    const log: Array<HTMLInputElement | null> = []

    const Input = ({ ref }: { ref: Ref<HTMLInputElement> }) => <input aria-label="Name" ref={ref} />

    const { unmount } = render(
      <Input
        ref={(element) => {
          log.push(element)
        }}
      />,
    )

    const element = screen.getByRole("textbox", { name: "Name" })

    expect(log).toStrictEqual([element])

    unmount()

    expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument()
    expect(log).toStrictEqual([element, null])
  })
})

describe("headless", () => {
  it("never invokes the callback", () => {
    const log: Array<Element | null> = []

    const root = mount(
      <div
        ref={(element) => {
          log.push(element)
        }}
      />,
    )

    expect(log).toStrictEqual([])

    root.unmount()

    expect(log).toStrictEqual([])
  })
})

describe("public-types", () => {
  it("infers callback refs from a custom intrinsic element augmentation", () => {
    const node = (
      <contract-input
        label="Name"
        ref={(element) => {
          expectTypeOf(element).toEqualTypeOf<HTMLInputElement | null>()
        }}
      />
    )

    expect(node.kind).toBe("native")

    const invalid = (
      <contract-input
        // @ts-expect-error augmented intrinsic props remain checked
        label={42}
      />
    )

    expect(invalid.kind).toBe("native")
  })

  it("infers callback ref element types for JSX and element factories", () => {
    const log: Array<Element | null> = []

    render(
      <>
        <input
          aria-label="Name"
          ref={(element) => {
            expectTypeOf(element).toEqualTypeOf<HTMLInputElement | null>()
            log.push(element)
          }}
        />
        {h(
          "button",
          {
            type: "button",
            ref(element) {
              expectTypeOf(element).toEqualTypeOf<HTMLButtonElement | null>()
              log.push(element)
            },
          },
          "action",
        )}
        <svg
          role="img"
          aria-label="Diagram"
          ref={(element) => {
            expectTypeOf(element).toEqualTypeOf<SVGSVGElement | null>()
            log.push(element)
          }}
        />
      </>,
    )

    expect(log).toStrictEqual([
      screen.getByRole("textbox", { name: "Name" }),
      screen.getByRole("button", { name: "action" }),
      screen.getByRole("img", { name: "Diagram" }),
    ])
  })

  it("defaults to DOM elements and preserves specialized callback parameters", () => {
    expectTypeOf<RefCallback>().parameter(0).toEqualTypeOf<globalThis.Element | null>()
    expectTypeOf<RefCallback<HTMLInputElement>>()
      .parameter(0)
      .toEqualTypeOf<HTMLInputElement | null>()
    expectTypeOf<RefCallback<HTMLInputElement>>().returns.toEqualTypeOf<void>()
    expectTypeOf<RefCallback>().toExtend<RefCallback<HTMLInputElement>>()
    expectTypeOf<RefCallback<HTMLButtonElement>>().not.toExtend<RefCallback<HTMLInputElement>>()
  })
})

describe("errors", () => {
  it("settles a branch removal requested by its attachment callback", async () => {
    const log: Array<string> = []

    const visible = Signal(false)

    const App = () =>
      use(visible) ? (
        <p
          ref={(node) => {
            log.push(node === null ? "detach" : "attach")
            visible.write(false)
          }}
        >
          temporary
        </p>
      ) : (
        <p>empty</p>
      )

    const { act } = render(<App />)

    expect(screen.getByText("empty")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(() => visible.write(true))

    expect(screen.getByText("empty")).toBeInTheDocument()
    expect(log).toStrictEqual(["attach", "detach"])
  })

  it("cancels pending sibling attachments when a ref unmounts its root", async () => {
    const log: Array<string> = []

    const visible = Signal(false)

    const App = () =>
      use(visible) ? (
        <>
          <p
            ref={(node) => {
              log.push(node === null ? "first:detach" : "first:attach")
              unmount()
            }}
          >
            first
          </p>
          <p
            ref={(node) => {
              log.push(node === null ? "second:detach" : "second:attach")
            }}
          >
            second
          </p>
        </>
      ) : (
        <p>empty</p>
      )

    const { act, unmount } = render(<App />)

    expect(screen.getByText("empty")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(() => visible.write(true))

    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(screen.queryByText("second")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["first:attach", "first:detach"])
  })
})
