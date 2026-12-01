import { useEffect } from "@owanturist/signal-dom"

it("rejects calls outside component rendering", () => {
  expect(() => useEffect(() => undefined, [])).toThrow(
    "useEffect can only be called while a component renders",
  )
})
