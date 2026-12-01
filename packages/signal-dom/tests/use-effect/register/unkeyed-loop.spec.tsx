import { mount, useEffect } from "@owanturist/signal-dom"

it("rejects duplicate call identities", () => {
  const App = () => {
    for (const _value of [1, 2]) {
      useEffect(() => undefined, [])
    }

    return <div />
  }

  expect(() => mount(<App />)).toThrow('","effect"] is used twice in one render.')
})
