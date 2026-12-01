import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it.for([
  { host: "render", schedule: (work: VoidFunction) => work() },
  { host: "effect", schedule: (work: VoidFunction) => useEffect(work, [work]) },
])("reads current sources untracked after $host", async ({ schedule }, { monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  let continuation = Promise.resolve()

  const Content = () => {
    log.push("render")
    schedule(() => {
      continuation = Promise.resolve().then(() => {
        log.push(
          use((current) => {
            expect(current).toBe(monitor)
            return source.read(current)
          }),
        )
      })
    })
    return null
  }

  const { act } = render(<Content />)

  expect(log).toStrictEqual(["render"])

  act(() => {
    source.write(2)
  })
  await continuation

  expect(log).toStrictEqual(["render", 2])

  act(() => {
    source.write(3)
  })
  await continuation

  expect(log).toStrictEqual(["render", 2])
})
