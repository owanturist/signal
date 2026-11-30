// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import { act, keyed, mount, read, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "./helpers"
import { Effect, Ref } from "./fixtures/uncompiled"

it("requires the compiler for refs", () => {
  expect(() => mount(<Ref />)).toThrow("useRef requires the signal-dom hooks compiler.")
})

it("requires the compiler for effects", () => {
  expect(() => mount(<Effect />)).toThrow("useEffect requires the signal-dom hooks compiler.")
})

it("throws when one ref identity is used twice in a render", () => {
  const App = () => {
    for (const value of [1, 2]) {
      useRef(value)
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('","ref"] is used twice in one render.')
})

it("throws when one effect identity is used twice in a render", () => {
  const App = () => {
    for (const _value of [1, 2]) {
      useEffect(() => undefined, [])
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('","effect"] is used twice in one render.')
})

it("throws when a creator is called in an event handler", async () => {
  const log: Array<unknown> = []

  const user = userEvent.setup()
  const App = () => (
    <button
      type="button"
      onClick={() => {
        try {
          useRef(1)
        } catch (error) {
          log.push(error)
        }
      }}
    >
      click me
    </button>
  )

  const { unmount } = render(<App />)

  expect(log).toStrictEqual([])

  await user.click(screen.getByRole("button", { name: "click me" }))

  expect(log).toStrictEqual([new Error("useRef can only be called while a component renders")])

  unmount()
})

it("throws when a creator is called in an effect", () => {
  const App = () => {
    useEffect(() => {
      useRef(1)
    }, [])

    return <div />
  }

  expect(() => mount(<App />)).toThrow("useRef can only be called while a component renders")
})

it("throws when two siblings share a key", () => {
  const Item = () => <div />

  const App = () => (
    <div>
      {keyed(1, () => (
        <Item />
      ))}
      {keyed(1, () => (
        <Item />
      ))}
    </div>
  )

  expect(() => mount(<App />)).toThrow("Two siblings share the key 1.")
})

it("throws when renders keep writing to a signal they read", () => {
  const count = Signal(0)

  const App = () => {
    count.write(read(count) + 1)

    return <div />
  }

  const root = mount(<App />)

  expect(() => act(root, () => undefined)).toThrow("Too many renders")

  root.unmount()
})
