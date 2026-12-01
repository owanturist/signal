import { Signal } from "@owanturist/signal"
import { h, keyed, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("replaces the element despite matching tags across branches", () => {
  const active = Signal(true)

  const App = () => {
    if (use(active)) {
      return keyed("active", () => <div>active</div>)
    }

    return keyed("inactive", () => <div>inactive</div>)
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("active")

  const first = screen.getByText("active")

  expect(first).not.toBeNull()

  act(() => {
    active.write(false)
  })

  expect(container.textContent).toBe("inactive")

  const second = screen.getByText("inactive")

  expect(second).not.toBeNull()
  expect(second).not.toBe(first)
  expect(first?.parentNode).toBeNull()

  act(() => {
    active.write(true)
  })

  expect(container.textContent).toBe("active")
  expect(screen.getByText("active")).not.toBe(first)
  expect(screen.getByText("active")).not.toBe(second)
  expect(second?.parentNode).toBeNull()

  unmount()
})

it("replaces the element when its tag or key changes", () => {
  const tag = Signal("div")
  const identity = Signal("first")

  const App = () => keyed(use(identity), () => h(use(tag), {}, ["content"]))

  const { act, unmount } = render(<App />)

  expect(screen.getByText("content").textContent).toBe("content")

  const first = screen.getByText("content")

  expect(first.tagName).toBe("DIV")

  act(() => {
    tag.write("span")
  })

  expect(screen.getByText("content").tagName).toBe("SPAN")
  expect(screen.getByText("content").textContent).toBe("content")
  expect(first?.parentNode).toBeNull()

  const second = screen.getByText("content")

  act(() => {
    identity.write("second")
  })

  expect(screen.getByText("content").textContent).toBe("content")
  expect(screen.getByText("content")).not.toBe(second)
  expect(second?.parentNode).toBeNull()

  unmount()
})
