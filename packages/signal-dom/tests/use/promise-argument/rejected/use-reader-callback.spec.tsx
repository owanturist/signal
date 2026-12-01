import { mount, use } from "@owanturist/signal-dom"

it("throws the exact promise rejection reason", async () => {
  const failure = new Error("request failed")
  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: failure,
  })

  const Content = () => {
    const value = use(() => use(promise))

    return <p>{value}</p>
  }

  await expect(async () => mount(<Content />)).rejects.toBe(failure)
})

it("rejects promise access when the reader has no render owner", () => {
  const log: Array<string> = []

  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: new Error("request failed"),
  })
  const read = () =>
    use(() => {
      log.push("reader")
      return use(promise)
    })

  expect(read).toThrow("use can only be called while a component renders")
  expect(log).toStrictEqual(["reader"])
})
