import { Signal } from "@owanturist/signal"
import { keyed, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

const ROW_LABEL = /^[ab]$/u

describe("same-identity", () => {
  it("retains state and DOM at each unkeyed position", async () => {
    const user = userEvent.setup()
    const items = Signal(["a", "b"])

    const Row = ({ label }: { label: string }) => {
      const count = useRef(() => Signal(0))

      return (
        <button type="button" onClick={() => count.write((value) => value + 1)}>
          {label}:{use(count)}
        </button>
      )
    }

    const App = () => (
      <div>
        {use(items).map((item) => (
          <Row label={item} />
        ))}
      </div>
    )

    const { act, container, unmount } = render(<App />)

    expect(container.textContent).toBe("a:0b:0")

    const first = screen.getByRole("button", { name: "a:0" })
    const second = screen.getByRole("button", { name: "b:0" })

    await user.click(first)

    expect(container.textContent).toBe("a:1b:0")

    act(() => {
      items.write(["b", "a"])
    })

    expect(container.textContent).toBe("b:1a:0")
    expect(screen.getAllByRole("button")[0]).toBe(first)
    expect(screen.getAllByRole("button")[1]).toBe(second)

    unmount()
  })
})

describe("reorder", () => {
  it("moves keyed component ranges and cleans up only removed components", () => {
    const log: Array<string> = []

    const items = Signal(["a", "b"])

    const Content = ({ label }: { label: string }) => {
      useEffect(() => {
        log.push(`start:${label}`)

        return () => {
          log.push(`stop:${label}`)
        }
      }, [label])

      return <span>{label}</span>
    }

    const Row = ({ label }: { label: string }) => <Content label={label} />

    const App = () => <div>{use(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

    const { act, container, unmount } = render(<App />)

    expect(container.textContent).toBe("ab")
    expect(log).toStrictEqual(["start:a", "start:b"])

    const first = screen.getByText("a")
    const second = screen.getByText("b")

    act(() => {
      items.write(["b", "a"])
    })

    expect(container.textContent).toBe("ba")
    expect(screen.getAllByText(ROW_LABEL)[0]).toBe(second)
    expect(screen.getAllByText(ROW_LABEL)[1]).toBe(first)
    expect(log).toStrictEqual(["start:a", "start:b"])

    act(() => {
      items.write(["b"])
    })

    expect(container.textContent).toBe("b")
    expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

    unmount()
  })
})

describe("empty-region", () => {
  it("retains its position when becoming visible without a parent render", () => {
    const log: Array<string> = []

    const mode = Signal(0)

    const Middle = () => {
      const value = use(mode)

      return value === 0 ? null : value === 1 ? "middle" : <span>middle</span>
    }

    const App = () => {
      log.push("parent")

      return (
        <div>
          before
          <Middle />
          after
        </div>
      )
    }

    const { act, container, unmount } = render(<App />)

    expect(container.textContent).toBe("beforeafter")
    expect(log).toStrictEqual(["parent"])

    act(() => {
      mode.write(1)
    })

    expect(container.textContent).toBe("beforemiddleafter")
    expect(screen.queryByText("middle")).toBeNull()
    expect(log).toStrictEqual(["parent"])

    act(() => {
      mode.write(2)
    })

    expect(container.textContent).toBe("beforemiddleafter")
    expect(screen.getByText("middle").textContent).toBe("middle")

    act(() => {
      mode.write(0)
    })

    expect(container.textContent).toBe("beforeafter")
    expect(screen.queryByText("middle")).toBeNull()
    expect(log).toStrictEqual(["parent"])

    unmount()
  })

  it("moves empty keyed ranges before they become visible", () => {
    const items = Signal(["a", "b"])
    const active = Signal(false)

    const Row = ({ label }: { label: string }) => (use(active) ? <span>{label}</span> : null)

    const App = () => <div>{use(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

    const { act, container, unmount } = render(<App />)

    expect(container.textContent).toBe("")

    act(() => {
      items.write(["b", "a"])
    })

    expect(container.textContent).toBe("")

    act(() => {
      active.write(true)
    })

    expect(container.textContent).toBe("ba")

    unmount()
  })
})
