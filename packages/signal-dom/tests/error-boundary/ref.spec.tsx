import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it.each([
    { kind: "signal", create: (write: (value: Element | null) => void) => ({ write }) },
    { kind: "callback", create: (write: (value: Element | null) => void) => write },
  ])("shows the fallback when a queued $kind ref assignment throws", async ({ create }) => {
    const log: Array<string> = []

    const failure = new Error("ref failed")
    const element = create((value) => {
      if (value !== null) {
        throw failure
      }
    })

    const Fallback = () => {
      log.push("fallback")

      return <p>failed</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<Fallback />}>
        <p ref={element}>ready</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act()

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["fallback"])
  })
})

describe("errors", () => {
  it("handles a throwing old ref during replacement without repeating its detach", async () => {
    const log: Array<unknown> = []

    const replaced = Signal(false)
    const first = (element: Element | null) => {
      log.push(["first", element])
      if (element === null) {
        throw new Error("detach failed")
      }
    }
    const second = (element: Element | null) => {
      log.push(["second", element])
    }

    const Content = () => <p ref={use(replaced) ? second : first}>ready</p>

    const { act, unmount } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    const element = screen.getByText("ready")

    expect(log).toStrictEqual([["first", element]])

    await act(() => replaced.write(true))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
    ])

    unmount()

    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
    ])
  })

  it.each([
    { kind: "signal", create: (write: (value: Element | null) => void) => ({ write }) },
    { kind: "callback", create: (write: (value: Element | null) => void) => write },
  ])("shows the fallback when a $kind ref throws on detach", async ({ create }) => {
    const log: Array<Element | null> = []

    const active = Signal(true)
    const ref = create((element) => {
      log.push(element)

      if (element === null) {
        throw new Error("detach failed")
      }
    })

    const Content = () => use(active) && <p ref={ref}>ready</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    const element = screen.getByText("ready")

    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual([element])

    await act(() => {
      active.write(false)
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.queryByText("ready")).not.toBeInTheDocument()
    expect(log).toStrictEqual([element, null])
  })
})

describe("update", () => {
  it("retries after a failed detach when the parent supplies changed child props", async () => {
    const version = Signal(0)
    const ref = (element: Element | null) => {
      if (element === null) {
        throw new Error("detach failed")
      }
    }

    const Content = ({ version }: { version: number }) => (
      <p ref={version === 0 ? ref : undefined}>{version}</p>
    )

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content version={use(version)} />
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()

    await act(() => version.write(1))

    expect(screen.getByText("failed")).toBeInTheDocument()

    await act(() => version.write(2))

    expect(screen.getByText("2")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
  })

  it("recovers from attachment failure when the parent replaces the failing ref", async () => {
    const log: Array<Element | null> = []

    const broken = Signal(true)

    const Content = ({ broken }: { broken: boolean }) => (
      <p
        ref={(element) => {
          log.push(element)
          if (broken && element !== null) {
            throw new Error("ref failed")
          }
        }}
      >
        ready
      </p>
    )

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content broken={use(broken)} />
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual([expect.any(HTMLParagraphElement)])

    await act()

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([expect.any(HTMLParagraphElement), null])

    await act(() => broken.write(false))

    expect(log).toStrictEqual([expect.any(HTMLParagraphElement), null, screen.getByText("ready")])
  })
})

describe("unmount", () => {
  it("propagates root detach failures without calling the ref twice", () => {
    const log: Array<Element | null> = []

    const failure = new Error("detach failed")

    const { unmount } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <p
          ref={(element) => {
            log.push(element)
            if (element === null) {
              throw failure
            }
          }}
        >
          ready
        </p>
      </ErrorBoundary>,
    )

    const element = screen.getByText("ready")

    expect(log).toStrictEqual([element])

    expect(unmount).toThrow(failure)
    expect(unmount).not.toThrow()
    expect(log).toStrictEqual([element, null])
  })
})
