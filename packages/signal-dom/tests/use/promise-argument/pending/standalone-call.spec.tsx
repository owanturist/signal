import { use } from "@owanturist/signal-dom"

it("rejects promise access outside component rendering", () => {
  const promise = new Promise<string>(() => undefined)

  expect(() => use(promise)).toThrow("use can only be called while a component renders")
})
