import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("publishes signal refs before effects and clears replaced and unmounted refs", ({ monitor }) => {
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

  expect(second.read(monitor)).toBeNull()
  expect(container.childNodes).toHaveLength(0)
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
