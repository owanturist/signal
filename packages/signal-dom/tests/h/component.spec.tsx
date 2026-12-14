import { Signal } from "@owanturist/signal"
import { use, useEffect, useRef } from "@owanturist/signal-dom"

import { render } from "../helpers"

describe("early-return", () => {
  it("retains preceding siblings while disposing and recreating omitted children", async () => {
    const log: Array<string> = []

    const active = Signal(true)

    const Child = ({ label }: { label: string }) => {
      useRef(() => {
        log.push(`init:${label}`)
      })
      useEffect(() => {
        log.push(`start:${label}`)

        return () => {
          log.push(`stop:${label}`)
        }
      }, [label])

      return null
    }

    const Content = () => {
      if (!use(active)) {
        return (
          <div>
            <Child label="before" />
          </div>
        )
      }

      return (
        <div>
          <Child label="before" />
          <Child label="after" />
        </div>
      )
    }

    const { act } = render(<Content />)

    expect(log).toStrictEqual(["init:before", "init:after", "start:before", "start:after"])

    await act(() => active.write(false))

    expect(log).toStrictEqual([
      "init:before",
      "init:after",
      "start:before",
      "start:after",
      "stop:after",
    ])

    await act(() => active.write(true))

    expect(log).toStrictEqual([
      "init:before",
      "init:after",
      "start:before",
      "start:after",
      "stop:after",
      "init:after",
      "start:after",
    ])
  })
})
