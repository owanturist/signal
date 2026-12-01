import { Signal } from "@owanturist/signal"
import { keyed, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("retains elements and text nodes across batched reactive updates", () => {
  const count = Signal(0)

  const App = () => <div title={String(use(count))}>count:{use(count)}</div>

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("count:0")
  expect(screen.getByText("count:0").title).toBe("0")

  const element = screen.getByText("count:0")
  const label = element?.firstChild
  const value = element?.lastChild

  act(() => {
    count.write(1)
    count.write(2)

    expect(container.textContent).toBe("count:0")
  })

  expect(container.textContent).toBe("count:2")
  expect(screen.getByText("count:2")).toBe(element)
  expect(element?.firstChild).toBe(label)
  expect(element?.lastChild).toBe(value)
  expect(element?.title).toBe("2")

  unmount()
})

it.for([
  { name: "no key", key: undefined },
  { name: "the same key", key: "shared" },
])("retains the element across branches with $name", ({ key }) => {
  const active = Signal(true)

  const App = () => {
    if (use(active)) {
      return key === undefined ? <div>active</div> : keyed(key, () => <div>active</div>)
    }

    return key === undefined ? <div>inactive</div> : keyed(key, () => <div>inactive</div>)
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("active")

  const element = screen.getByText("active")

  expect(element).not.toBeNull()

  act(() => {
    active.write(false)
  })

  expect(container.textContent).toBe("inactive")
  expect(screen.getByText("inactive")).toBe(element)

  act(() => {
    active.write(true)
  })

  expect(container.textContent).toBe("active")
  expect(screen.getByText("active")).toBe(element)

  unmount()
})
