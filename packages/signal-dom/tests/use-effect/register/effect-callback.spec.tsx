import { useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls outside component rendering", () => {
  const log: Array<string> = []

  const Content = () => {
    useEffect(() => {
      log.push("effect")
      expect(() => useEffect(() => undefined, [])).toThrow(
        "useEffect can only be called while a component renders",
      )
    }, [])

    return null
  }

  render(<Content />)

  expect(log).toStrictEqual(["effect"])
})
