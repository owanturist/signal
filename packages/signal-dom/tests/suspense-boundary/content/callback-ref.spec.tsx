import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

describe("initial", () => {
  it("never attaches refs from an abandoned initial attempt", async () => {
    const log: Array<Element | null> = []

    const pending = deferred<string>()

    const Content = () => <p>{use(pending.promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <span
          ref={(element) => {
            log.push(element)
          }}
        >
          sibling
        </span>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      pending.resolve("ready")
      await pending.promise
    })

    expect(log).toStrictEqual([screen.getByText("sibling")])
  })
})

describe("update", () => {
  it("retains a stable ref through hiding and reveal without calling it again", async () => {
    const log: Array<Element | null> = []

    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const pending = deferred<string>()
    const promise = Signal(ready)
    const ref = (element: Element | null) => {
      log.push(element)
    }

    const Content = () => <p ref={ref}>{use(use(promise))}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    const element = screen.getByText("ready")

    expect(log).toStrictEqual([element])

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(element).not.toBeInTheDocument()
    expect(log).toStrictEqual([element])

    await act(async () => {
      pending.resolve("updated")
      await pending.promise
    })

    expect(screen.getByText("updated")).toBe(element)
    expect(log).toStrictEqual([element])
  })
})

describe("errors", () => {
  it("routes attachment failure on reveal to the enclosing error boundary", async () => {
    const log: Array<Element | null> = []

    const pending = deferred<string>()

    const Content = () => (
      <p
        ref={(element) => {
          log.push(element)
          if (element !== null) {
            throw new Error("ref failed")
          }
        }}
      >
        {use(pending.promise)}
      </p>
    )

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      pending.resolve("ready")
      await pending.promise
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([expect.any(HTMLParagraphElement), null])
  })
})

describe("unmount", () => {
  it("clears a retained hidden ref once on actual unmount", async () => {
    const log: Array<Element | null> = []

    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const pending = deferred<string>()
    const promise = Signal(ready)
    const ref = (element: Element | null) => {
      log.push(element)
    }

    const Content = () => <p ref={ref}>{use(use(promise))}</p>

    const { act, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    const element = screen.getByText("ready")

    expect(log).toStrictEqual([element])

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([element])

    unmount()
    unmount()

    expect(log).toStrictEqual([element, null])
  })
})
