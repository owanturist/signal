import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

describe("update", () => {
  it("retains the detached element through suspension and reveal", async ({ monitor }) => {
    const first = Object.assign(Promise.resolve("first"), {
      status: "fulfilled",
      value: "first",
    })
    const second = deferred<string>()
    const promise = Signal<Promise<string>>(first)
    const element = Signal<Element | null>(null)

    const Content = () => <p ref={element}>{use(use(promise))}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    const content = screen.getByText("first")

    expect(element.read(monitor)).toBe(content)

    act(() => {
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
  it("clears the retained element when unmounted while suspended", ({ monitor }) => {
    const ready = Object.assign(Promise.resolve("ready"), {
      status: "fulfilled",
      value: "ready",
    })
    const pending = deferred<string>()
    const promise = Signal<Promise<string>>(ready)
    const element = Signal<Element | null>(null)

    const Content = () => <p ref={element}>{use(use(promise))}</p>

    const { act, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    const content = screen.getByText("ready")

    expect(element.read(monitor)).toBe(content)

    act(() => {
      promise.write(pending.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(element.read(monitor)).toBe(content)

    unmount()

    expect(element.read(monitor)).toBeNull()
  })
})
