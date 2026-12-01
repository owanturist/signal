import { mount, useEffect, useRef } from "@owanturist/signal-dom"

it("rejects calls outside component rendering", () => {
  const App = () => {
    useEffect(() => {
      useRef(1)
    }, [])

    return <div />
  }

  expect(() => mount(<App />)).toThrow("useRef can only be called while a component renders")
})
