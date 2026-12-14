import { Signal } from "@owanturist/signal"
import { keyed, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

const Counter = ({ label }: { label: string }) => {
  const count = useRef(() => Signal(0))

  return (
    <button type="button" onClick={() => count.write((value) => value + 1)}>
      {label}:{use(count)}
    </button>
  )
}

describe("reorder", () => {
  it("moves prop-free children into keyed order without rendering them again", async () => {
    const log: Array<string> = []

    const order = Signal<Array<"a" | "b">>(["a", "b"])

    const First = () => {
      log.push("render:a")
      return <span>a</span>
    }

    const Second = () => {
      log.push("render:b")
      return <span>b</span>
    }

    const children = { a: First, b: Second }

    const App = () => (
      <div role="status">
        {use(order).map((key) => {
          const Child = children[key]
          return keyed(key, () => <Child />)
        })}
      </div>
    )

    const { act } = render(<App />)
    const first = screen.getByText("a")
    const second = screen.getByText("b")

    expect(screen.getByRole("status")).toHaveTextContent("ab")
    expect(log).toStrictEqual(["render:a", "render:b"])

    await act(() => order.write(["b", "a"]))

    expect(screen.getByRole("status")).toHaveTextContent("ba")
    expect(screen.getByText("a")).toBe(first)
    expect(screen.getByText("b")).toBe(second)
    expect(log).toStrictEqual(["render:a", "render:b"])
  })

  it("retains each item's state", async () => {
    const user = userEvent.setup()
    const labels = Signal(["a", "b"])

    const App = () => (
      <div>{use(labels).map((label) => keyed(label, () => <Counter label={label} />))}</div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))

    expect(text(root)).toBe("a:0b:1")

    await act(() => {
      labels.write(["b", "a"])
    })
    expect(text(root)).toBe("b:1a:0")

    unmount()
  })

  it("retains components inside keyed element nodes", async () => {
    const user = userEvent.setup()
    const labels = Signal(["a", "b"])

    const App = () => (
      <div>
        {use(labels).map((label) =>
          keyed(label, () => (
            <div>
              <Counter label={label} />
            </div>
          )),
        )}
      </div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))

    expect(text(root)).toBe("a:0b:1")

    await act(() => {
      labels.write(["b", "a"])
    })
    expect(text(root)).toBe("b:1a:0")

    unmount()
  })
})

describe("removal", () => {
  it("cancels a removed item's queued render and effect rerun", async () => {
    const log: Array<string> = []

    const labels = Signal(["a", "b"])
    const value = Signal(0)

    const Item = ({ label }: { label: string }) => {
      log.push(`render:${label}:${use(value)}`)

      useEffect(() => {
        const current = use(value)

        log.push(`start:${label}:${current}`)

        return () => {
          log.push(`stop:${label}:${current}`)
        }
      }, [label])

      return <button type="button">{label}</button>
    }

    const App = () => (
      <div>{use(labels).map((label) => keyed(label, () => <Item label={label} />))}</div>
    )

    const { act } = render(<App />)

    expect(screen.getAllByRole("button")).toHaveLength(2)
    expect(screen.getAllByRole("button")[0]).toHaveTextContent("a")
    expect(screen.getAllByRole("button")[1]).toHaveTextContent("b")
    expect(log).toStrictEqual(["render:a:0", "render:b:0", "start:a:0", "start:b:0"])

    const survivor = screen.getByRole("button", { name: "b" })

    await act(() => {
      value.write(1)
      labels.write(["b"])
    })

    expect(screen.queryByRole("button", { name: "a" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "b" })).toBe(survivor)
    expect(log).toStrictEqual([
      "render:a:0",
      "render:b:0",
      "start:a:0",
      "start:b:0",
      "render:b:1",
      "stop:a:0",
      "stop:b:0",
      "start:b:1",
    ])
  })
})
