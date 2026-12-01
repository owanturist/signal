import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("early-return", () => {
  it("skips a pending promise until the guarded content becomes active", async () => {
    const value = deferred<number>()
    const active = Signal(false)

    const Content = () => {
      if (!use(active)) {
        return <p>inactive</p>
      }

      return <p>{use(value.promise)}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("inactive")).toBeInTheDocument()

    act(() => {
      active.write(true)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      value.resolve(2)
      await value.promise
    })

    expect(screen.getByText("2")).toBeInTheDocument()
  })
})

describe("unkeyed-loop", () => {
  it("reads repeated promises while preserving subsequent hooks and reads", async () => {
    const first = deferred<number>()
    const second = deferred<number>()
    const count = Signal(0)
    const promises = [first.promise, second.promise]

    const Content = () => {
      let sum = 0

      for (const promise of promises) {
        sum += use(promise)
      }

      const label = useRef("sum")

      return (
        <p>
          {label}: {sum + use(count)}
        </p>
      )
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      first.resolve(2)
      second.resolve(3)
      await Promise.all(promises)
    })

    expect(screen.getByText("sum: 5")).toBeInTheDocument()

    act(() => {
      count.write(1)
    })

    expect(screen.getByText("sum: 6")).toBeInTheDocument()
  })
})
