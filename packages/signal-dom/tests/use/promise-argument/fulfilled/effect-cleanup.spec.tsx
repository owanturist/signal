import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../../helpers"

it("rejects render-only reads even when the value is available", () => {
  const log: Array<string> = []

  const promise = Object.assign(Promise.resolve("ready"), {
    status: "fulfilled",
    value: "ready",
  })

  const Content = () => {
    useEffect(() => {
      log.push("effect")

      return () => {
        log.push("cleanup")

        use(promise)
      }
    }, [])

    return null
  }

  const { unmount } = render(<Content />)

  expect(log).toStrictEqual(["effect"])

  expect(unmount).toThrow("use can only be called while a component renders")

  expect(log).toStrictEqual(["effect", "cleanup"])
})
