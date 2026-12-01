import { Signal } from "@owanturist/signal"
import { keyed, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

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
