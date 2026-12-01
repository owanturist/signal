import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it.each(["render", "effect"])(
  "rejects when a scheduled %s fails during an async action",
  async (kind) => {
    const log: Array<string> = []

    const failure = new Error(`${kind} failed`)
    const count = Signal(0)

    const App = () => {
      const value = use(count)

      log.push(`render:${value}`)

      if (kind === "render" && value === 1) {
        throw failure
      }

      useEffect(() => {
        log.push(`effect:${value}`)

        if (kind === "effect" && value === 1) {
          throw failure
        }
      }, [value])

      return <div>{value}</div>
    }

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:0", "effect:0"])

    await expect(
      act(async () => {
        await Promise.resolve()
        count.write(1)
      }),
    ).rejects.toBe(failure)

    expect(log).toStrictEqual(
      kind === "render"
        ? ["render:0", "effect:0", "render:1"]
        : ["render:0", "effect:0", "render:1", "effect:1"],
    )
  },
)

it("keeps capturing errors for a pending action after an overlapping action completes", async () => {
  const failure = new Error("render failed")
  const count = Signal(0)
  let resume: VoidFunction = () => undefined
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })

  const App = () => {
    if (use(count) === 1) {
      throw failure
    }

    return <div>ready</div>
  }

  const { act } = render(<App />)

  expect(screen.getByText("ready")).toBeInTheDocument()

  const first = act(async () => undefined)
  const second = act(async () => {
    await pending
    count.write(1)
  })

  await first
  resume()

  await expect(second).rejects.toBe(failure)
})
