import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("reads current sources without subscribing on rerun or unmount", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(10)
  const trigger = Signal(0)

  const Content = () => {
    log.push("render")
    useEffect(() => {
      use(trigger)
      return () => {
        log.push(
          use((current) => {
            expect(current).toBe(monitor)
            return source.read(current)
          }),
        )
      }
    }, [])

    return null
  }

  const { act, unmount } = render(<Content />)

  expect(log).toStrictEqual(["render"])

  act(() => {
    source.write(11)
  })

  expect(log).toStrictEqual(["render"])

  act(() => {
    trigger.write(1)
  })

  expect(log).toStrictEqual(["render", 11])

  act(() => {
    source.write(12)
  })

  expect(log).toStrictEqual(["render", 11])

  unmount()

  expect(log).toStrictEqual(["render", 11, 12])
})
