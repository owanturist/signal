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
  const ref = (element: HTMLParagraphElement | null) => {
    expect(() => use(promise)).toThrow("use can only be called while a component renders")

    log.push(element)
  }

  const { unmount } = render(<p ref={ref}>ready</p>)

  const element = screen.getByText("ready")

  expect(log).toStrictEqual([element])

  unmount()

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual([element, null])
})
