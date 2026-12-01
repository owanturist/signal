import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it.for([
  { host: "render", schedule: (work: VoidFunction) => work() },
  { host: "effect", schedule: (work: VoidFunction) => useEffect(work, [work]) },
])("reads current sources untracked after $host", ({ schedule }, { monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  vi.useFakeTimers()

  const Content = () => {
    log.push("render")
    schedule(() => {
      setTimeout(() => {
        log.push(
          use((current) => {
            expect(current).toBe(monitor)
            return source.read(current)
          }),
        )
      }, 0)
    })
    return null
  }

  const { act } = render(<Content />)

  expect(log).toStrictEqual(["render"])

  act(() => {
    source.write(2)
  })
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", 2])

  act(() => {
    source.write(3)
  })
  vi.runAllTimers()

  expect(log).toStrictEqual(["render", 2])
  vi.useRealTimers()
})
