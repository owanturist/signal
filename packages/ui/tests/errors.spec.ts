import { Signal } from "@owanturist/signal"

import { button, component, div, key, mount, read, useEffect, useRef } from "../src"

import { click } from "./helpers"

it("throws when one ref identity is used twice in a render", () => {
  const App = component(() => {
    useRef(1, "value")
    useRef(2, "value")

    return div({}, [])
  })

  expect(() => mount(App())).toThrow('The identity ["value","ref"] is used twice in one render.')
})

it("throws when one effect identity is used twice in a render", () => {
  const App = component(() => {
    useEffect(() => undefined, [], "value")
    useEffect(() => undefined, [], "value")

    return div({}, [])
  })

  expect(() => mount(App())).toThrow('The identity ["value","effect"] is used twice in one render.')
})

it("throws when a creator is called in an event handler", () => {
  const App = component(() =>
    button(
      {
        onClick: () => {
          useRef(1, "late")
        },
      },
      ["click me"],
    ),
  )

  const root = mount(App())

  expect(() => click(root, "click me")).toThrow(
    "useRef can only be called while a component renders",
  )
})

it("throws when a creator is called in an effect", () => {
  const App = component(() => {
    useEffect(
      () => {
        useRef(1, "late")
      },
      [],
      "effect",
    )

    return div({}, [])
  })

  expect(() => mount(App())).toThrow("useRef can only be called while a component renders")
})

it("throws when read is called during an effect's initial run", () => {
  const source = Signal(0)

  const App = component(() => {
    useEffect(
      () => {
        read(source)
      },
      [],
      "effect",
    )

    return div({}, [])
  })

  expect(() => mount(App())).toThrow("read can only be called while a component renders")
})

it("throws when read is called during an effect's signal-driven re-run", () => {
  const log: Array<number> = []

  const source = Signal(0)

  const App = component(() => {
    useEffect(
      (monitor) => {
        const value = source.read(monitor)

        if (value > 0) {
          read(source)
        }

        log.push(value)
      },
      [],
      "effect",
    )

    return div({}, [])
  })

  const root = mount(App())

  expect(log).toStrictEqual([0])

  source.write(1)

  expect(() => root.flush()).toThrow("read can only be called while a component renders")
  expect(log).toStrictEqual([0])

  root.unmount()
})

it("throws when a signal is read outside a render", () => {
  expect(() => read(Signal(0))).toThrow("read can only be called while a component renders")
})

it("throws when two siblings share a key", () => {
  const Item = component(() => div({}, []))

  const App = component(() => div({}, [key(1, () => Item()), key(1, () => Item())]))

  expect(() => mount(App())).toThrow("Two siblings share the key 1.")
})

it("throws when renders keep writing to a signal they read", () => {
  const count = Signal(0)

  const App = component(() => {
    count.write(read(count) + 1)

    return div({}, [])
  })

  const root = mount(App())

  expect(() => root.flush()).toThrow("Too many renders")

  root.unmount()
})
