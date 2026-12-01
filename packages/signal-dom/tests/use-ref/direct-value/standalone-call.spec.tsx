import { useRef } from "@owanturist/signal-dom"

it("rejects calls outside component rendering", () => {
  expect(() => useRef(1)).toThrow("useRef can only be called while a component renders")
})
