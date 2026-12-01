// @vitest-environment node

import { mount } from "@owanturist/signal-dom"

it("never invokes the callback", () => {
  const log: Array<Element | null> = []

  const root = mount(
    <div
      ref={(element) => {
        log.push(element)
      }}
    />,
  )

  expect(log).toStrictEqual([])

  root.unmount()

  expect(log).toStrictEqual([])
})
