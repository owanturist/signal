import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("waits for all pending siblings before committing their DOM, refs, and effects", async ({
    monitor,
  }) => {
    const log: Array<string> = []

    const first = deferred<string>()
    const second = deferred<string>()
    const firstRef = Signal<Element | null>(null)
    const secondRef = Signal<Element | null>(null)

    const Content = ({
      promise,
      element,
    }: {
      promise: Promise<string>
      element: typeof firstRef
    }) => {
      const label = use(promise)

      useEffect(() => {
        log.push(`start:${label}`)
      }, [label])

      return <p ref={element}>{label}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content promise={first.promise} element={firstRef} />
        <Content promise={second.promise} element={secondRef} />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(screen.queryByText("second")).not.toBeInTheDocument()
    expect(firstRef.read(monitor)).toBeNull()
    expect(secondRef.read(monitor)).toBeNull()
    expect(log).toStrictEqual([])

    await act(async () => {
      first.resolve("first")
      await first.promise
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(screen.queryByText("second")).not.toBeInTheDocument()
    expect(firstRef.read(monitor)).toBeNull()
    expect(secondRef.read(monitor)).toBeNull()
    expect(log).toStrictEqual([])

    await act(async () => {
      second.resolve("second")
      await second.promise
    })

    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(firstRef.read(monitor)).toBe(screen.getByText("first"))
    expect(secondRef.read(monitor)).toBe(screen.getByText("second"))
    expect(log).toStrictEqual(["start:first", "start:second"])
  })
})

describe("update", () => {
  it("discovers later promises in a loop and reveals only after the final settlement", async () => {
    const log: Array<number> = []

    const first = deferred<number>()
    const second = deferred<number>()
    const promises = [first.promise, second.promise]

    const Content = () => {
      let sum = 0
      for (const promise of promises) {
        sum += use(promise)
        log.push(sum)
      }
      return <p>{sum}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      first.resolve(2)
      await first.promise
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([2])

    await act(async () => {
      second.resolve(3)
      await second.promise
    })

    expect(screen.getByText("5")).toBeInTheDocument()
    expect(log).toStrictEqual([2, 2, 5])
  })

  it("does not commit an earlier sibling's DOM changes when a later sibling suspends", async () => {
    const value = deferred<string>()
    const pending = deferred<string>()
    const promise = Signal(value.promise)
    const label = Signal("first")

    const Sibling = () => <p>{use(label)}</p>

    const Content = () => <p>{use(use(promise))}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Sibling />
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      value.resolve("ready")
      await value.promise
    })

    const sibling = screen.getByText("first")

    expect(screen.getByText("ready")).toBeInTheDocument()

    await act(() => {
      label.write("second")
      promise.write(pending.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(sibling).toHaveTextContent("first")

    await act(async () => {
      pending.resolve("next")
      await pending.promise
    })

    expect(screen.getByText("second")).toBe(sibling)
    expect(screen.getByText("next")).toBeInTheDocument()
  })
})

describe("unmount", () => {
  it("cleans committed sibling effects and refs", ({ monitor }) => {
    const log: Array<string> = []

    const firstRef = Signal<Element | null>(null)
    const secondRef = Signal<Element | null>(null)

    const Content = ({ label, element }: { label: string; element: typeof firstRef }) => {
      useEffect(() => {
        log.push(`start:${label}`)

        return () => {
          log.push(`stop:${label}`)
        }
      }, [label])

      return <p ref={element}>{label}</p>
    }

    const { unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content label="first" element={firstRef} />
        <Content label="second" element={secondRef} />
      </SuspenseBoundary>,
    )

    expect(firstRef.read(monitor)).toBe(screen.getByText("first"))
    expect(secondRef.read(monitor)).toBe(screen.getByText("second"))
    expect(log).toStrictEqual(["start:first", "start:second"])

    unmount()

    expect(firstRef.read(monitor)).toBeNull()
    expect(secondRef.read(monitor)).toBeNull()
    expect(log).toStrictEqual(["start:first", "start:second", "stop:first", "stop:second"])
  })
})

describe("errors", () => {
  it("uses render order when several pending siblings reject before retry", async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const firstFailure = new Error("first failed")
    const secondFailure = new Error("second failed")

    const First = () => <p>{use(first.promise)}</p>

    const Second = () => <p>{use(second.promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <First />
        <Second />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await expect(
      act(async () => {
        second.reject(secondFailure)
        first.reject(firstFailure)
        await Promise.allSettled([first.promise, second.promise])
      }),
    ).rejects.toBe(firstFailure)
  })

  it("reports the first failing sibling in render order without evaluating later siblings", () => {
    const log: Array<string> = []

    const first = new Error("first failed")
    const second = new Error("second failed")

    const First = () => {
      log.push("first")
      throw first
    }
    const Second = () => {
      log.push("second")
      throw second
    }

    expect(() =>
      render(
        <SuspenseBoundary fallback={<p>loading</p>}>
          <First />
          <Second />
        </SuspenseBoundary>,
      ),
    ).toThrow(first)

    expect(log).toStrictEqual(["first"])
  })
})
