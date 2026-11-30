import { Signal } from "@owanturist/signal"
import { keyed, mount, read, useRef } from "@owanturist/signal-dom"

import { click, text } from "./helpers"

function useCounter() {
  const count = useRef(() => Signal(0))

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

  const App = () => (
    <div>
      {read(items).map((item) =>
        keyed(item.id, () => {
          const count = useRef(() => Signal(0))

          return (
            <button type="button" onClick={() => count.write((value) => value + 1)}>
              {item.name}:{read(count)}
            </button>
          )
        }),
      )}
    </div>
  )

  const root = mount(<App />)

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
  const App = () => {
    const menu = keyed("menu", () => useCounter())
    const dialog = keyed("dialog", () => useCounter())

    return (
      <div>
        <button type="button" onClick={menu.increment}>
          menu:{read(menu.count)}
        </button>
        <button type="button" onClick={dialog.increment}>
          dialog:{read(dialog.count)}
        </button>
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("menu:0dialog:0")

  click(root, "menu:0")
  root.flush()

  expect(text(root)).toBe("menu:1dialog:0")
})

it("lets helpers call helpers", () => {
  function usePair() {
    return [keyed("first", () => useCounter()), keyed("second", () => useCounter())] as const
  }

  const App = () => {
    const [left, right] = keyed("left", () => usePair())
    const [other] = keyed("right", () => usePair())

    return (
      <div>
        <button type="button" onClick={left.increment}>
          left:{read(left.count)}
        </button>
        <button type="button" onClick={right.increment}>
          right:{read(right.count)}
        </button>
        <button type="button" onClick={other.increment}>
          other:{read(other.count)}
        </button>
      </div>
    )
  }

  const root = mount(<App />)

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

  const Row = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{read(count)}
      </button>
    )
  }

  function useRow(label: string) {
    return keyed("row", () => <Row label={label} />)
  }

  const App = () => <div>{read(labels).map((label) => keyed(label, () => useRow(label)))}</div>

  const root = mount(<App />)

  expect(text(root)).toBe("a:0b:0")

  click(root, "b:0")
  root.flush()
  labels.write(["b", "a"])
  root.flush()

  // every row would share the helper's key "row" if the loop's key didn't win
  expect(text(root)).toBe("b:1a:0")
})

it("throws when a helper repeats at one call site without item keys", () => {
  const App = () => {
    for (const _value of [1, 2]) {
      useCounter()
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('","ref"] is used twice in one render.')
})

it("throws when the same helper is called twice with the same key", () => {
  const App = () => {
    for (const _value of [1, 2]) {
      keyed("counter", () => useCounter())
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('The identity ["counter",')
})
