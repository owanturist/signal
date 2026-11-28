import { Signal } from "@owanturist/signal"

import { button, component, div, key, mount, read, useRef } from "../src"

import { click, text } from "./helpers"

function useCounter() {
  const count = useRef(() => Signal(0), "count")

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

it("keeps per-item state when the list reorders", () => {
  const items = Signal([
    { id: 1, name: "a" },
    { id: 2, name: "b" },
  ])

  const App = component(() =>
    div(
      {},
      read(items).map((item) =>
        key(item.id, () => {
          const count = useRef(() => Signal(0), "count")

          return button(
            {
              onClick: () => count.write((value) => value + 1),
            },
            [item.name, ":", read(count)],
          )
        }),
      ),
    ),
  )

  const root = mount(App())

  expect(text(root)).toBe("a:0b:0")

  click(root, "b:0")
  root.flush()
  expect(text(root)).toBe("a:0b:1")

  items.write((current) => [...current].reverse())
  root.flush()
  expect(text(root)).toBe("b:1a:0")

  click(root, "a:0")
  root.flush()
  expect(text(root)).toBe("b:1a:1")

  // an item that leaves loses its state
  items.write((current) => current.filter((item) => item.id !== 2))
  root.flush()
  items.write((current) => [...current, { id: 2, name: "b" }])
  root.flush()
  expect(text(root)).toBe("a:1b:0")
})

it("keeps separate state for two calls of the same helper", () => {
  const App = component(() => {
    const menu = key("menu", () => useCounter())
    const dialog = key("dialog", () => useCounter())

    return div({}, [
      button({ onClick: menu.increment }, ["menu:", read(menu.count)]),
      button({ onClick: dialog.increment }, ["dialog:", read(dialog.count)]),
    ])
  })

  const root = mount(App())

  expect(text(root)).toBe("menu:0dialog:0")

  click(root, "menu:0")
  root.flush()

  expect(text(root)).toBe("menu:1dialog:0")
})

it("lets helpers call helpers", () => {
  function usePair() {
    return [key("first", () => useCounter()), key("second", () => useCounter())] as const
  }

  const App = component(() => {
    const [left, right] = key("left", () => usePair())
    const [other] = key("right", () => usePair())

    return div({}, [
      button({ onClick: left.increment }, ["left:", read(left.count)]),
      button({ onClick: right.increment }, ["right:", read(right.count)]),
      button({ onClick: other.increment }, ["other:", read(other.count)]),
    ])
  })

  const root = mount(App())

  expect(text(root)).toBe("left:0right:0other:0")

  click(root, "right:0")
  root.flush()
  click(root, "other:0")
  root.flush()
  click(root, "other:1")
  root.flush()

  expect(text(root)).toBe("left:0right:1other:2")
})

it("re-keys a node that a helper already keyed", () => {
  const labels = Signal(["a", "b"])

  const Row = component((label: string) => {
    const count = useRef(() => Signal(0), "count")

    return button(
      {
        onClick: () => count.write((value) => value + 1),
      },
      [label, ":", read(count)],
    )
  })

  function useRow(label: string) {
    return key("row", () => Row(label))
  }

  const App = component(() =>
    div(
      {},
      read(labels).map((label) => key(label, () => useRow(label))),
    ),
  )

  const root = mount(App())

  expect(text(root)).toBe("a:0b:0")

  click(root, "b:0")
  root.flush()
  labels.write(["b", "a"])
  root.flush()

  // every row would share the helper's key "row" if the loop's key didn't win
  expect(text(root)).toBe("b:1a:0")
})

it("throws when the same helper is called twice without a key", () => {
  const App = component(() => {
    useCounter()
    useCounter()

    return div({}, [])
  })

  expect(() => mount(App())).toThrow('The identity ["count","ref"] is used twice in one render.')
})

it("throws when the same helper is called twice with the same key", () => {
  const App = component(() => {
    key("counter", () => useCounter())
    key("counter", () => useCounter())

    return div({}, [])
  })

  expect(() => mount(App())).toThrow(
    'The identity ["counter","count","ref"] is used twice in one render.',
  )
})
