import { Signal } from "@owanturist/signal"
import { use, useRef } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("reads sources without subscribing the component", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)

  const Content = () => {
    log.push("render")
    useRef(() => {
      log.push(
        use((current) => {
          expect(current).toBe(monitor)
          return source.read(current)
        }),
      )
    })

    return null
  }

  const { act } = render(<Content />)

  expect(log).toStrictEqual(["render", 1])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", 1])
})
