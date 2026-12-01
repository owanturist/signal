import { mount, useRef } from "@owanturist/signal-dom"

it("rejects duplicate call identities", () => {
  const App = () => {
    for (const value of [1, 2]) {
      useRef(value)
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('","ref"] is used twice in one render.')
})
