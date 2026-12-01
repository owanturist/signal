import { useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls outside component rendering", () => {
  const log: Array<string> = []

  const Content = () => (
    <p
      ref={() => {
        log.push("ref")
        expect(() => useEffect(() => undefined, [])).toThrow(
          "useEffect can only be called while a component renders",
        )
      }}
    />
  )

  const { unmount } = render(<Content />)

  expect(log).toStrictEqual(["ref"])

  unmount()

  expect(log).toStrictEqual(["ref", "ref"])
})
