import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("clears replaced and removed callbacks while retaining the element", () => {
  const log: Array<readonly [string, HTMLParagraphElement | null]> = []

  const selected = Signal(0)
  const first = (element: HTMLParagraphElement | null) => {
    log.push(["first", element])
  }
  const second = (element: HTMLParagraphElement | null) => {
    log.push(["second", element])
  }
  const refs = [first, second, undefined] as const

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
