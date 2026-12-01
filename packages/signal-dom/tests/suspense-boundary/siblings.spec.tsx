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

    act(() => {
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
