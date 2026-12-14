import { Signal } from "@owanturist/signal"
import { use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("branch-change", () => {
  it("starts a fresh lifetime when rendering creates a new component definition", async () => {
    const log: Array<string> = []

    const label = Signal("first")

    const App = () => {
      const current = use(label)

      // biome-ignore lint/correctness/noNestedComponentDefinitions: verifies the lifecycle of a definition recreated during render
      const Item = () => {
        const initial = useRef(() => {
          log.push(`init:${current}`)

          return current
        })

        useEffect(() => {
          log.push(`start:${initial}`)

          return () => {
            log.push(`stop:${initial}`)
          }
        }, [])

        return <button type="button">{initial}</button>
      }

      return <Item />
    }

    const { act } = render(<App />)

    expect(screen.getByRole("button", { name: "first" })).toBeInTheDocument()
    expect(log).toStrictEqual(["init:first", "start:first"])

    const first = screen.getByRole("button", { name: "first" })

    await act(() => {
      label.write("second")
    })

    expect(screen.getByRole("button", { name: "second" })).not.toBe(first)
    expect(first).not.toBeInTheDocument()
    expect(log).toStrictEqual([
      "init:first",
      "start:first",
      "init:second",
      "stop:first",
      "start:second",
    ])
  })
})
