import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("waits for the result before settling queued updates", async () => {
  const log: Array<string> = []

  const count = Signal(0)

  const App = () => {
    const value = use(count)

    log.push(`render:${value}`)
    useEffect(() => {
      log.push(`effect:${value}`)
    }, [value])

    return <div>{value}</div>
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByText("0")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0", "effect:0"])

  const completion = act(async () => {
    log.push("action:start")
    await Promise.resolve()
    count.write(1)
    log.push("action:end")
  })

  expect(screen.getByText("0")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0", "effect:0", "action:start"])

  await completion

  expect(screen.getByText("1")).toBeInTheDocument()
  expect(log).toStrictEqual([
    "render:0",
    "effect:0",
    "action:start",
    "action:end",
    "render:1",
    "effect:1",
  ])

  unmount()
})
