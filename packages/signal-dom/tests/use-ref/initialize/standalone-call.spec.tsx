import { useRef } from "@owanturist/signal-dom"

it("rejects calls without executing the initializer", () => {
  const log: Array<string> = []

  expect(() =>
    useRef(() => {
      log.push("initializer")
      return 1
    }),
  ).toThrow("useRef can only be called while a component renders")

  expect(log).toStrictEqual([])
})
