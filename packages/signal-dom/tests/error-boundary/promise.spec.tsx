import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("renders a caller-provided recovery value without showing the fallback", async () => {
    const value = deferred<string>()
    const recovered = value.promise.catch(() => "recovered")

    const Content = () => <p>{use(recovered)}</p>

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      value.reject(new Error("request failed"))
      await recovered
    })

    expect(screen.getByText("recovered")).toBeInTheDocument()
    expect(screen.queryByText("failed")).not.toBeInTheDocument()
  })
})

describe("update", () => {
  it.each([
    { source: "props", suspense: "inside" },
    { source: "signal", suspense: "inside" },
    { source: "props", suspense: "outside" },
    { source: "signal", suspense: "outside" },
  ])(
    "retries pending, rejected, and fulfilled replacements from $source with the suspense boundary $suspense",
    async ({ source, suspense }) => {
      const log: Array<string> = []

      const failure = new Error("user missing")
      const missing = Promise.reject<string>(failure)
      Object.assign(missing, {
        status: "rejected",
        reason: failure,
      })
      const pending = deferred<string>()
      const ready = Promise.resolve("Alice")
      Object.assign(ready, {
        status: "fulfilled",
        value: "Alice",
      })
      const cache = { missing, pending: pending.promise, ready }
      const selected = Signal<keyof typeof cache>("missing")

      missing.catch(() => undefined)

      const Content = ({ id }: { id: keyof typeof cache }) => {
        const key = source === "props" ? id : use(selected)

        log.push(key)

        return <h1>{use(cache[key])}</h1>
      }

      const App = () => {
        const content = <Content id={source === "props" ? use(selected) : "missing"} />

        return suspense === "inside" ? (
          <ErrorBoundary fallback={<p>failed</p>}>
            <SuspenseBoundary fallback={<p>loading</p>}>{content}</SuspenseBoundary>
          </ErrorBoundary>
        ) : (
          <SuspenseBoundary fallback={<p>loading</p>}>
            <ErrorBoundary fallback={<p>failed</p>}>{content}</ErrorBoundary>
          </SuspenseBoundary>
        )
      }

      const { act } = render(<App />)

      expect(screen.getByText("failed")).toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["missing"])

      await act(() => {
        selected.write("pending")
      })

      expect(screen.getByText("loading")).toBeInTheDocument()
      expect(screen.queryByText("failed")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["missing", "pending"])

      await act(async () => {
        pending.reject(new Error("user deleted"))
        await pending.promise.catch(() => undefined)
      })

      expect(screen.getByText("failed")).toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["missing", "pending", "pending"])

      await act(() => {
        selected.write("missing")
      })

      expect(screen.getByText("failed")).toBeInTheDocument()
      expect(log).toStrictEqual(["missing", "pending", "pending", "missing"])

      await act(() => {
        selected.write("ready")
      })

      expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
      expect(screen.queryByText("failed")).not.toBeInTheDocument()
      expect(screen.queryByText("loading")).not.toBeInTheDocument()
      expect(log).toStrictEqual(["missing", "pending", "pending", "missing", "ready"])
    },
  )
})

describe("unmount", () => {
  it("recovers and disposes one failed root without affecting another shared-promise consumer", async () => {
    const log: Array<string> = []

    const failed = Promise.resolve("unused")
    Object.assign(failed, {
      status: "rejected",
      reason: new Error("failed"),
    })
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const source = Signal(failed)

    const Content = ({ label }: { label: string }) => {
      log.push(label)
      return (
        <p>
          {label}:{use(use(source))}
        </p>
      )
    }

    const first = render(
      <ErrorBoundary fallback={<p>first failed</p>}>
        <Content label="first" />
      </ErrorBoundary>,
    )
    const second = render(
      <ErrorBoundary fallback={<p>second failed</p>}>
        <Content label="second" />
      </ErrorBoundary>,
    )

    expect(screen.getByText("first failed")).toBeInTheDocument()
    expect(screen.getByText("second failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second"])

    const firstUpdate = first.act(() => source.write(ready))

    expect(screen.getByText("first:ready")).toBeInTheDocument()
    expect(screen.getByText("second failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second", "first"])

    second.unmount()
    await Promise.all([firstUpdate, second.act()])

    expect(screen.getByText("first:ready")).toBeInTheDocument()
    expect(screen.queryByText("second failed")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["first", "second", "first"])
  })
})
