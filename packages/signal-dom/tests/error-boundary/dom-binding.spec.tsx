import { type Monitor, type ReadableSignal, Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("update", () => {
  it("recovers when a failed binding's dependency changes", async () => {
    const log: Array<string> = []

    const broken = Signal(false)
    const title = {
      read(monitor: Monitor) {
        log.push("read")
        if (broken.read(monitor)) {
          throw new Error("failed")
        }
        return "ready"
      },
    }

    const Content = () => (
      <button type="button" title={title}>
        preview
      </button>
    )

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["read"])

    await act(() => broken.write(true))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["read", "read"])

    await act(() => broken.write(false))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["read", "read", "read"])
  })

  it("recovers from a binding error in suspense-hidden content when its signal changes", async () => {
    const log: Array<string> = []

    const pending = deferred<string>()
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const promise = Signal(ready)
    const title = Signal<{ toString: () => string }>("first")

    const Content = () => {
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])
      return (
        <p
          // @ts-expect-error The object value lets toString throw during native property application.
          title={title}
        >
          {use(use(promise))}
        </p>
      )
    }

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("ready")).toHaveAttribute("title", "first")
    expect(log).toStrictEqual(["start"])

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(() =>
      title.write({
        toString() {
          throw new Error("hidden binding failed")
        },
      }),
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])

    await act(() => title.write("corrected"))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])

    await act(async () => {
      pending.resolve("ready again")
      await pending.promise
    })

    expect(screen.getByText("ready again")).toHaveAttribute("title", "corrected")
    expect(log).toStrictEqual(["start", "stop", "start"])
  })

  it("replaces failed dependencies on each retry and ignores the previous source", async () => {
    const log: Array<string> = []

    const selected = Signal<"first" | "second">("first")
    const sources = { first: Signal(false), second: Signal(true) }
    const title: ReadableSignal<string> = {
      read(monitor) {
        const name = selected.read(monitor)
        log.push(name)

        if (sources[name].read(monitor)) {
          throw new Error("failed")
        }

        return "ready"
      },
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <button type="button" title={title}>
          preview
        </button>
      </ErrorBoundary>,
    )

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["first"])

    await act(() => sources.first.write(true))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "first"])

    await act(() => selected.write("second"))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "first", "second"])

    await act(() => sources.first.write(false))

    expect(log).toStrictEqual(["first", "first", "second"])

    await act(() => sources.second.write(false))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["first", "first", "second", "second"])
  })

  it.each([
    { stage: "initial", initial: "broken", expected: "failed" },
    { stage: "update", initial: "ready", expected: "0" },
  ])(
    "retries a custom read failure during $stage when corrected child props arrive",
    async ({ initial, expected }) => {
      const log: Array<string> = []

      const state = Signal(initial)
      const revision = Signal(0)
      const title: ReadableSignal<string> = {
        read(monitor) {
          const value = state.read(monitor)
          log.push(value)
          if (value === "broken") {
            throw new Error("read failed")
          }
          return value
        },
      }

      const Content = ({ version }: { version: number }) => (
        <button type="button" title={title}>
          {version}
        </button>
      )

      const App = () => (
        <ErrorBoundary fallback={<p>failed</p>}>
          <Content version={use(revision)} />
        </ErrorBoundary>
      )

      const { act } = render(<App />)

      expect(screen.getByText(expected)).toBeInTheDocument()
      expect(log).toStrictEqual([initial])

      await act(() => state.write("broken"))

      expect(screen.getByText("failed")).toBeInTheDocument()

      await act(() => {
        state.write("corrected")
        revision.write(1)
      })

      expect(screen.getByRole("button", { name: "1" })).toHaveAttribute("title", "corrected")
    },
  )

  it("recovers a failed binding after corrected child props arrive", async () => {
    const revision = Signal(0)
    const title = Signal<{ toString: () => string }>("ready")

    const Content = ({ version }: { version: number }) => (
      <button
        type="button"
        // @ts-expect-error The object value lets toString throw during native property application.
        title={title}
      >
        {version}
      </button>
    )

    const App = () => (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content version={use(revision)} />
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("button", { name: "0" })).toHaveAttribute("title", "ready")

    await act(() =>
      title.write({
        toString() {
          throw new Error("failed")
        },
      }),
    )

    expect(screen.getByText("failed")).toBeInTheDocument()

    await act(() => {
      title.write("corrected")
      revision.write(1)
    })

    expect(screen.getByRole("button", { name: "1" })).toHaveAttribute("title", "corrected")
  })

  it("recovers from a property application failure when its bound signal changes", async () => {
    const log: Array<string> = []

    const title = Signal<{ toString: () => string }>("ready")

    const Content = () => {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return (
        <button
          type="button"
          // @ts-expect-error The object value lets toString throw during native property application.
          title={title}
        >
          action
        </button>
      )
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["start"])

    await act(() => {
      title.write({
        toString() {
          throw new Error("property failed")
        },
      })
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])

    await act(() => title.write("corrected"))

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "corrected")
    expect(log).toStrictEqual(["start", "stop", "start"])
  })
})

describe("enclosing-boundary", () => {
  it("keeps failed dependencies when an enclosing suspense boundary hides and reveals content", async () => {
    const log: Array<string> = []

    const broken = Signal(true)
    const pending = deferred<string>()
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const promise = Signal(ready)
    const title: ReadableSignal<string> = {
      read(monitor) {
        log.push("read")

        if (broken.read(monitor)) {
          throw new Error("binding failed")
        }

        return "corrected"
      },
    }

    const Sibling = () => <p>{use(use(promise))}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <ErrorBoundary fallback={<p>failed</p>}>
          <button type="button" title={title}>
            preview
          </button>
        </ErrorBoundary>
        <Sibling />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["read"])

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["read"])

    await act(async () => {
      pending.resolve("settled")
      await pending.promise
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(screen.getByText("settled")).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["read"])

    await act(() => broken.write(false))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "corrected")
    expect(screen.getByText("settled")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["read", "read"])
  })

  it("retains an initially failed binding's dependencies when its fallback also throws", async () => {
    const log: Array<string> = []

    const source = Signal("broken")
    const title: ReadableSignal<string> = {
      read(monitor) {
        const value = source.read(monitor)
        log.push(value)

        if (value === "broken") {
          throw new Error("binding failed")
        }

        return value
      },
    }

    const Fallback = () => {
      throw new Error("fallback failed")
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>outer failed</p>}>
        <ErrorBoundary fallback={<Fallback />}>
          <button type="button" title={title}>
            preview
          </button>
        </ErrorBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("outer failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["broken"])

    await act(() => source.write("corrected"))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "corrected")
    expect(log).toStrictEqual(["broken", "corrected"])
  })

  it("retains a binding's failed update dependencies when its fallback also throws", async () => {
    const log: Array<string> = []

    const source = Signal("ready")
    const title: ReadableSignal<string> = {
      read(monitor) {
        const value = source.read(monitor)
        log.push(value)

        if (value === "broken") {
          throw new Error("binding failed")
        }

        return value
      },
    }

    const Fallback = () => {
      throw new Error("fallback failed")
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>outer failed</p>}>
        <ErrorBoundary fallback={<Fallback />}>
          <button type="button" title={title}>
            preview
          </button>
        </ErrorBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["ready"])

    await act(() => source.write("broken"))

    expect(screen.getByText("outer failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["ready", "broken"])

    await act(() => source.write("corrected"))

    expect(screen.getByRole("button", { name: "preview" })).toHaveAttribute("title", "corrected")
    expect(log).toStrictEqual(["ready", "broken", "corrected"])
  })
})

describe("initial", () => {
  it("retries failed dependencies while discarding speculative refs and effects", async ({
    monitor,
  }) => {
    const log: Array<string> = []

    const broken = Signal(true)
    const element = Signal<Element | null>(null)
    const title: ReadableSignal<string> = {
      read(current) {
        if (broken.read(current)) {
          throw new Error("read failed")
        }

        return "ready"
      },
    }

    const Content = () => {
      useEffect(() => {
        log.push("effect")
      }, [])
      return (
        <button type="button" title={title} ref={element}>
          action
        </button>
      )
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(element.read(monitor)).toBeNull()
    expect(log).toStrictEqual([])

    await act(() => broken.write(false))

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "ready")
    expect(element.read(monitor)).toBe(screen.getByRole("button", { name: "action" }))
    expect(log).toStrictEqual(["effect"])
  })
})
