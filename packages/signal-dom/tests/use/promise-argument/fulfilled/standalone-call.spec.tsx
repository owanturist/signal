import { use } from "@owanturist/signal-dom"

it("rejects reads without a rendering component", () => {
  const promise = Promise.resolve(1)

  expect(() => use(promise)).toThrow("use can only be called while a component renders")
})

it("rejects a tagged available value without a rendering component", () => {
  const promise = Object.assign(Promise.resolve("ready"), { status: "fulfilled", value: "ready" })

  expect(() => use(promise)).toThrow("use can only be called while a component renders")
})
