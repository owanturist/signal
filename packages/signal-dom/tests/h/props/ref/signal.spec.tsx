import { Signal } from "@owanturist/signal"
import { type Ref, mount, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("attach", () => {
  it("assigns the signal before effects run", ({ monitor }) => {
    const log: Array<HTMLDivElement | null> = []

    const ref = Signal<HTMLDivElement | null>(null)

    const App = () => {
      useEffect(() => {
        log.push(ref.read(monitor))
      }, [])

      return <div ref={ref}>ready</div>
    }

    render(<App />)

    expect(log).toStrictEqual([screen.getByText("ready")])
  })
})

describe("replacement", () => {
  it("clears the old signal and assigns the retained element to the new signal before effects", ({
    monitor,
  }) => {
    const log: Array<string> = []

    const first = Signal<HTMLDivElement | null>(null)
    const second = Signal<HTMLDivElement | null>(null)
    const selected = Signal(true)

    const App = () => {
      const ref = use(selected) ? first : second

      useEffect(() => {
        log.push(ref.read(monitor)?.textContent ?? "missing")
      }, [ref])

      return <div ref={ref}>ready</div>
    }

    const { act, container, unmount } = render(<App />)
    const element = first.read(monitor)

    expect(container.textContent).toBe("ready")
    expect(element).toBe(screen.getByText("ready"))
    expect(second.read(monitor)).toBeNull()
    expect(log).toStrictEqual(["ready"])

    act(() => {
      selected.write(false)
    })

    expect(first.read(monitor)).toBeNull()
    expect(second.read(monitor)).toBe(element)
    expect(log).toStrictEqual(["ready", "ready"])

    unmount()
  })

  it("clears the previous callback and publishes the retained element", ({ monitor }) => {
    const log: Array<HTMLDivElement | null> = []

    const element = Signal<HTMLDivElement | null>(null)
    const active = Signal(false)
    const callback = (value: HTMLDivElement | null) => {
      log.push(value)
    }

    const App = () => <div ref={use(active) ? element : callback}>ready</div>

    const { act, unmount } = render(<App />)

    const node = screen.getByText("ready")

    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([node])

    act(() => {
      active.write(true)
    })

    expect(element.read(monitor)).toBe(node)
    expect(log).toStrictEqual([node, null])

    unmount()

    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([node, null])
  })
})

describe("unmount", () => {
  it("clears the signal when the element unmounts", ({ monitor }) => {
    const ref = Signal<HTMLDivElement | null>(null)

    const { unmount } = render(<div ref={ref}>ready</div>)

    expect(ref.read(monitor)).toBe(screen.getByText("ready"))

    unmount()

    expect(ref.read(monitor)).toBeNull()
  })
})

describe("forwarding", () => {
  it("receives the forwarded element on attach and null on unmount", ({ monitor }) => {
    const ref = Signal<HTMLInputElement | null>(null)

    const Input = ({ ref }: { ref: Ref<HTMLInputElement> }) => <input aria-label="Name" ref={ref} />

    const { unmount } = render(<Input ref={ref} />)

    expect(ref.read(monitor)).toBe(screen.getByRole("textbox", { name: "Name" }))

    unmount()

    expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument()
    expect(ref.read(monitor)).toBeNull()
  })
})

describe("headless", () => {
  it("leaves the signal null without a native host", ({ monitor }) => {
    const element = Signal<Element | null>(null)

    const root = mount(<p ref={element}>ready</p>)

    expect(element.read(monitor)).toBeNull()

    root.unmount()

    expect(element.read(monitor)).toBeNull()
  })
})
