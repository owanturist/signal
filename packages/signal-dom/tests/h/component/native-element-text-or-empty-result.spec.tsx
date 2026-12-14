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
          // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Exercise component state at unkeyed positions.
          <Row label={item} />
        ))}
      </div>
    )

    const { act, container, unmount } = render(<App />)

    expect(container).toHaveTextContent("a:0b:0")

    const first = screen.getByRole("button", { name: "a:0" })
    const second = screen.getByRole("button", { name: "b:0" })

    await user.click(first)

    expect(container).toHaveTextContent("a:1b:0")

    await act(() => {
      items.write(["b", "a"])
    })

    expect(container).toHaveTextContent("b:1a:0")
    expect(screen.getAllByRole("button")[0]).toBe(first)
    expect(screen.getAllByRole("button")[1]).toBe(second)

    unmount()
  })
})

describe("reorder", () => {
  it("moves keyed component ranges and cleans up only removed components", async () => {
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

    expect(container).toHaveTextContent("ab")
    expect(log).toStrictEqual(["start:a", "start:b"])

    const first = screen.getByText("a")
    const second = screen.getByText("b")

    await act(() => {
      items.write(["b", "a"])
    })

    expect(container).toHaveTextContent("ba")
    expect(screen.getAllByText(ROW_LABEL)[0]).toBe(second)
    expect(screen.getAllByText(ROW_LABEL)[1]).toBe(first)
    expect(log).toStrictEqual(["start:a", "start:b"])

    await act(() => {
      items.write(["b"])
    })

    expect(container).toHaveTextContent("b")
    expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

    unmount()
  })
})

describe("empty-region", () => {
  it("retains its position when becoming visible without a parent render", async () => {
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

    expect(container).toHaveTextContent("beforeafter")
    expect(log).toStrictEqual(["parent"])

    await act(() => {
      mode.write(1)
    })

    expect(container).toHaveTextContent("beforemiddleafter")
    expect(screen.queryByText("middle")).toBeNull()
    expect(log).toStrictEqual(["parent"])

    await act(() => {
      mode.write(2)
    })

    expect(container).toHaveTextContent("beforemiddleafter")
    expect(screen.getByText("middle")).toHaveTextContent("middle")

    await act(() => {
      mode.write(0)
    })

    expect(container).toHaveTextContent("beforeafter")
    expect(screen.queryByText("middle")).toBeNull()
    expect(log).toStrictEqual(["parent"])

    unmount()
  })

  it("moves empty keyed ranges before they become visible", async () => {
    const items = Signal(["a", "b"])
    const active = Signal(false)

    const Row = ({ label }: { label: string }) => (use(active) ? <span>{label}</span> : null)

    const App = () => <div>{use(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

    const { act, container, unmount } = render(<App />)

    expect(container).toHaveTextContent("")

    await act(() => {
      items.write(["b", "a"])
    })

    expect(container).toHaveTextContent("")

    await act(() => {
      active.write(true)
    })

    expect(container).toHaveTextContent("ba")

    unmount()
  })
})
