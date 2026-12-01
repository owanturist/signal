import { Signal } from "@owanturist/signal"
import { type Ref, h, mount, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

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
  it("does not call an unchanged ref again when the element rerenders", () => {
    const log: Array<HTMLButtonElement | null> = []

    const tick = Signal(0)
    const ref: Ref<HTMLButtonElement> = (element) => {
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

    act(() => {
      tick.write(1)
    })

    expect(screen.getByRole("button", { name: "ready" })).toBe(element)
    expect(log).toStrictEqual([element])
  })
})

describe("replacement", () => {
  it("clears replaced and removed callbacks while retaining the element", () => {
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

    act(() => {
      selected.write(1)
    })

    expect(screen.getByText("ready")).toBe(element)
    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
      ["second", element],
    ])

    act(() => {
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

  it("clears the previous signal and attaches to the retained element", ({ monitor }) => {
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

    act(() => {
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
})
