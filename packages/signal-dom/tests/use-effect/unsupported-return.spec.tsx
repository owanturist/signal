import { useEffect } from "@owanturist/signal-dom"

import { render } from "../helpers"

const INVALID_USE_EFFECT_RESULT_ERROR = new TypeError(
  'The "useEffect" callback must return a cleanup function or undefined.',
)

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

    expect(() => render(<App />)).toThrow(INVALID_USE_EFFECT_RESULT_ERROR)
  })
})
