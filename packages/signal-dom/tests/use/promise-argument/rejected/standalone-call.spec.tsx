import { use } from "@owanturist/signal-dom"

it("rejects promise access outside component rendering", () => {
  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: new Error("request failed"),
  })

  expect(() => use(promise)).toThrow("use can only be called while a component renders")
})
