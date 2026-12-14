import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

describe("update", () => {
  it("retains the detached element through suspension and reveal", async ({ monitor }) => {
    const first = Promise.resolve("first")
    Object.assign(first, {
      status: "fulfilled",
      value: "first",
    })
    const second = deferred<string>()
    const promise = Signal(first)
    const element = Signal<Element | null>(null)

    const Content = () => <p ref={element}>{use(use(promise))}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    const content = screen.getByText("first")

    expect(element.read(monitor)).toBe(content)

    await act(() => {
      promise.write(second.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(content).not.toBeInTheDocument()
    expect(element.read(monitor)).toBe(content)

    await act(async () => {
      second.resolve("second")
      await second.promise
    })

    expect(screen.getByText("second")).toBe(content)
    expect(element.read(monitor)).toBe(content)
  })
})

describe("unmount", () => {
  it("clears the retained element when unmounted while suspended", async ({ monitor }) => {
    const ready = Promise.resolve("ready")
    Object.assign(ready, {
      status: "fulfilled",
      value: "ready",
    })
    const pending = deferred<string>()
    const promise = Signal(ready)
    const element = Signal<Element | null>(null)

    const Content = () => <p ref={element}>{use(use(promise))}</p>

    const { act, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    const content = screen.getByText("ready")

    expect(element.read(monitor)).toBe(content)

    await act(() => {
      promise.write(pending.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(element.read(monitor)).toBe(content)

    unmount()

    expect(element.read(monitor)).toBeNull()
  })
})

describe("errors", () => {
  it("defers replacement ref writes until hidden content can reveal", async () => {
    const log: Array<string> = []

    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })

    const pending = deferred<string>()
    const value = Signal(ready)
    const changed = Signal(false)
    const first = Signal<Element | null>(null)
    const failing = {
      write(node: Element | null) {
        if (node === null) {
          log.push("clear")
        } else {
          log.push("attach")
          throw new Error("ref failed")
        }
      },
    }

    const Content = () => <p ref={use(changed) ? failing : first}>{use(use(value))}</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(() => {
      value.write(pending.promise)
      changed.write(true)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      pending.resolve("next")
      await pending.promise
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["attach", "clear"])
  })
})
