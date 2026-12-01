import { Signal } from "@owanturist/signal"
import { mount, useRef } from "@owanturist/signal-dom"

function useCounter() {
  const count = useRef(() => Signal(0))

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

it("rejects repeated call identities without item keys", () => {
  const App = () => {
    for (const _value of [1, 2]) {
      useCounter()
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('","ref"] is used twice in one render.')
})
