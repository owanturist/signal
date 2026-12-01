import { mount, use, useEffect } from "@owanturist/signal-dom"

it("rejects render-only reads even when the value is available", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), {
    status: "fulfilled",
    value: "ready",
  })

  const Content = () => {
    useEffect(() => {
      log.push("effect")

      use(promise)
    }, [])

    return <p>ready</p>
  }

  expect(() => mount(<Content />)).toThrow("use can only be called while a component renders")
  expect(log).toStrictEqual(["effect"])
})
