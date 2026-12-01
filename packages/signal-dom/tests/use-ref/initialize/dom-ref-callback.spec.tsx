import { useRef } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("rejects calls without executing the initializer", () => {
  const log: Array<string> = []

  const Content = () => (
    <p
      ref={() => {
        log.push("ref")
        expect(() =>
          useRef(() => {
            log.push("initializer")
            return 1
          }),
        ).toThrow("useRef can only be called while a component renders")
      }}
    />
  )

  const { unmount } = render(<Content />)

  expect(log).toStrictEqual(["ref"])

  unmount()

  expect(log).toStrictEqual(["ref", "ref"])
})
