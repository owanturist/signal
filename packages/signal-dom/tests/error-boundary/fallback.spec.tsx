import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("suspends in the enclosing suspense boundary", async () => {
    const value = deferred<string>()

    const Broken = () => {
      throw new Error("failed")
    }

    const Fallback = () => <p>{use(value.promise)}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading fallback</p>}>
        <ErrorBoundary fallback={<Fallback />}>
          <Broken />
        </ErrorBoundary>
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading fallback")).toBeInTheDocument()

    await act(async () => {
      value.resolve("error message")
      await value.promise
    })

    expect(screen.getByText("error message")).toBeInTheDocument()
  })
})

describe("update", () => {
  it("updates its own reads while retaining failed-content dependencies", () => {
    const log: Array<string> = []

    const name = Signal("")
    const label = Signal("failed")

    const Content = () => {
      const value = use(name)

      log.push(`render:${value}`)

      if (value === "") {
        throw new Error("name required")
      }

      return <h1>{value}</h1>
    }

    const Fallback = () => <p>{use(label)}</p>

    const { act } = render(
      <ErrorBoundary fallback={<Fallback />}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    act(() => {
      label.write("enter a name")
    })

    expect(screen.getByText("enter a name")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    act(() => {
      name.write("Alice")
    })

    expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
    expect(screen.queryByText("enter a name")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice"])
  })

  it("updates fallback reads without retrying failed content through an enclosing boundary", () => {
    const log: Array<string> = []

    const label = Signal("failed")

    const Fallback = () => <p>{use(label)}</p>

    const Broken = () => {
      log.push("render")

      throw new Error("failed")
    }

    const App = () => (
      <ErrorBoundary fallback={<Fallback />}>
        <section>
          <Broken />
        </section>
      </ErrorBoundary>
    )

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <App />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])

    act(() => {
      label.write("try again later")
    })

    expect(screen.getByText("try again later")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])
  })
})

describe("enclosing-boundary", () => {
  it("retains failed dependencies when a fallback error reaches an enclosing boundary", () => {
    const log: Array<string> = []

    const name = Signal("")

    const Content = () => {
      const value = use(name)

      log.push(`render:${value}`)

      if (value === "") {
        throw new Error("name required")
      }

      return <h1>{value}</h1>
    }

    const Fallback = () => {
      throw new Error("fallback failed")
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <ErrorBoundary fallback={<Fallback />}>
          <Content />
        </ErrorBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    act(() => {
      name.write("Alice")
    })

    expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice"])
  })
})
