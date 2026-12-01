import { Signal } from "@owanturist/signal"
import { keyed, mount, useRef } from "@owanturist/signal-dom"

function useCounter() {
  const count = useRef(() => Signal(0))

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

it("rejects the same helper identity twice in one scope", () => {
  const App = () => {
    for (const _value of [1, 2]) {
      keyed("counter", () => useCounter())
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('The identity ["counter",')
})
