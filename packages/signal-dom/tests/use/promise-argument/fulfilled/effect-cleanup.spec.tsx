import { use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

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

    return <p>ready</p>
  }

  const { unmount } = render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect"])

  expect(unmount).toThrow("use can only be called while a component renders")

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["effect", "cleanup"])
})
