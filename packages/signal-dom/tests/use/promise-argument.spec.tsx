import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, keyed, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { type Deferred, deferred, render } from "../helpers"

describe("early-return", () => {
  it("stops suspending when an early return skips the pending read and resumes on reactivation", async () => {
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

    await act(() => {
      active.write(true)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() => {
      active.write(false)
    })

    expect(screen.getByText("inactive")).toBeInTheDocument()

    await act(async () => {
      value.resolve(2)
      await value.promise
    })

    expect(screen.getByText("inactive")).toBeInTheDocument()

    await act(() => {
      active.write(true)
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
      await first.promise
    })

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      second.resolve(3)
      await second.promise
    })

    expect(screen.getByText("sum: 5")).toBeInTheDocument()

    await act(() => {
      count.write(1)
    })

    expect(screen.getByText("sum: 6")).toBeInTheDocument()
  })

  it("retries the current promise list as loop membership grows and shrinks", async () => {
    const first = Promise.resolve(1)
    Object.assign(first, { status: "fulfilled", value: 1 })
    const second = deferred<number>()
    const promises = Signal([first])

    const Content = () => {
      let sum = 0

      for (const promise of use(promises)) {
        sum += use(promise)
      }

      return <p>{sum}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("1")).toBeInTheDocument()

    await act(() => promises.write([first, second.promise]))

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() => promises.write([second.promise]))

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      second.resolve(2)
      await second.promise
    })

    expect(screen.getByText("2")).toBeInTheDocument()

    await act(() => promises.write([second.promise, first]))

    expect(screen.getByText("3")).toBeInTheDocument()
  })
})

describe("if-else", () => {
  it("reads the selected promise branch and suspends only while that branch is pending", async () => {
    const first = Promise.resolve(1)
    Object.assign(first, { status: "fulfilled", value: 1 })
    const second = deferred<number>()
    const selected = Signal(true)

    const Content = () => {
      if (use(selected)) {
        return <p>{use(first)}</p>
      }

      return <p>{use(second.promise)}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()

    await act(() => selected.write(false))

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      second.resolve(2)
      await second.promise
    })

    expect(screen.getByText("2")).toBeInTheDocument()

    await act(() => selected.write(true))

    expect(screen.getByText("1")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
  })
})

describe("keyed-loop", () => {
  it.each([
    { outcome: "fulfills", settle: (value: Deferred<number>) => value.resolve(1) },
    { outcome: "rejects", settle: (value: Deferred<number>) => value.reject(new Error("stale")) },
  ])("ignores a removed item's promise that $outcome after reorder", async ({ settle }) => {
    const log: Array<string> = []

    const first = deferred<number>()
    const second = deferred<number>()
    const items = Signal([
      { id: "first", promise: first.promise },
      { id: "second", promise: second.promise },
    ])

    const Content = () => {
      log.push("render")

      return (
        <p role="status">
          {use(items).map(({ id, promise }) =>
            keyed(id, () => (
              <span>
                {id}:{use(promise)}|
              </span>
            )),
          )}
        </p>
      )
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    await act(() =>
      items.write([
        { id: "second", promise: second.promise },
        { id: "first", promise: first.promise },
      ]),
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render"])

    await act(() => items.write([{ id: "second", promise: second.promise }]))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render"])

    await act(async () => {
      settle(first)
      await first.promise.catch(() => undefined)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render"])

    await act(async () => {
      second.resolve(2)
      await second.promise
    })

    expect(screen.getByRole("status")).toHaveTextContent("second:2|")
    expect(log).toStrictEqual(["render", "render", "render", "render"])
  })
})
