import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

it("rejects render-only reads instead of throwing the reason on attach and detach", () => {
  const log: Array<HTMLParagraphElement | null> = []

  const value = deferred<string>()
  const promise = Object.assign(value.promise, {
    status: "rejected",
    reason: new Error("request failed"),
  })

  const { unmount } = render(
    <p
      ref={(element: HTMLParagraphElement | null) => {
        expect(() => use(promise)).toThrow("use can only be called while a component renders")

        log.push(element)
      }}
    >
      ready
    </p>,
  )

  const element = screen.getByText("ready")

  expect(log).toStrictEqual([element])

  unmount()

  expect(log).toStrictEqual([element, null])
})
