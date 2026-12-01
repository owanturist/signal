import { Signal } from "@owanturist/signal"
import { type Ref, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("calls a stable ref with the connected element before effects and null on unmount", () => {
  const log: Array<unknown> = []

  const tick = Signal(0)
  const ref: Ref<HTMLButtonElement> = (element) => {
    log.push(element, element?.isConnected ?? false)
  }

  const App = () => {
    log.push("render")

    use(tick)

    useEffect(() => {
      log.push("effect")

      return () => {
        log.push("cleanup")
      }
    }, [])

    return (
      <button type="button" ref={ref}>
        ready
      </button>
    )
  }

  const { act, unmount } = render(<App />)

  const element = screen.getByRole("button", { name: "ready" })

  expect(log).toStrictEqual(["render", element, true, "effect"])

  act(() => {
    tick.write(1)
  })

  expect(screen.getByRole("button", { name: "ready" })).toBe(element)
  expect(log).toStrictEqual(["render", element, true, "effect", "render"])

  unmount()

  expect(log).toStrictEqual(["render", element, true, "effect", "render", null, false, "cleanup"])
})
