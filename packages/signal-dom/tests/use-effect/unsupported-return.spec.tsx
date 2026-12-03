import { useEffect } from "@owanturist/signal-dom"

import { render } from "../helpers"

describe("initial", () => {
  it.each([
    { name: "number", listener: () => 1 },
    { name: "null", listener: () => null },
    { name: "promise", listener: () => Promise.resolve() },
  ])("rejects a $name cleanup result", ({ listener }) => {
    const App = () => {
      useEffect(
        // @ts-expect-error Only a cleanup function or undefined is supported.
        listener,
        [],
      )
      return null
    }

    expect(() => render(<App />)).toThrow(
      new TypeError('The "useEffect" callback must return a cleanup function or undefined.'),
    )
  })
})
