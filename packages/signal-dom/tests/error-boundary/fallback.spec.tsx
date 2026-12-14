import { type ReadableSignal, Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { deferred, render } from "../helpers"

describe("initial", () => {
  it("suspends in the enclosing suspense boundary", async () => {
    const value = deferred<string>()

    const Broken = () => {
      throw new Error("failed")
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading fallback</p>}>
        <ErrorBoundary fallback={() => <p>{use(value.promise)}</p>}>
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
  it("replaces the error supplied to the same fallback when a retry throws a new value", async () => {
    const reason = Signal("first")

    const Content = () => {
      throw use(reason)
    }

    const { act } = render(
      <ErrorBoundary fallback={({ error }) => <p role="alert">{String(error)}</p>}>
        <Content />
      </ErrorBoundary>,
    )

    const alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent("first")

    await act(() => reason.write("second"))

    expect(screen.getByRole("alert")).toBe(alert)
    expect(alert).toHaveTextContent("second")
  })

  it("updates its own reads while retaining failed-content dependencies", async () => {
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

    await act(() => {
      label.write("enter a name")
    })

    expect(screen.getByText("enter a name")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    await act(() => {
      name.write("Alice")
    })

    expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
    expect(screen.queryByText("enter a name")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice"])
  })

  it("updates fallback reads without retrying failed content through an enclosing boundary", async () => {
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

    await act(() => {
      label.write("try again later")
    })

    expect(screen.getByText("try again later")).toBeInTheDocument()
    expect(log).toStrictEqual(["render"])
  })
})

describe("enclosing-boundary", () => {
  it("gives each nested fallback its own failure", () => {
    const log: Array<unknown> = []

    const innerFailure = new Error("inner failure")

    const OuterContent = () => {
      // biome-ignore lint/style/useThrowOnlyError: An undefined throw must also reach the fallback.
      throw undefined
    }

    const InnerContent = () => {
      throw innerFailure
    }

    render(
      <ErrorBoundary
        fallback={({ error }) => {
          log.push(error)

          return (
            <ErrorBoundary
              fallback={({ error }) => {
                log.push(error)
                return null
              }}
            >
              <InnerContent />
            </ErrorBoundary>
          )
        }}
      >
        <OuterContent />
      </ErrorBoundary>,
    )

    expect(log).toStrictEqual([undefined, innerFailure])
  })

  it("retains failed dependencies when a fallback error reaches an enclosing boundary", async () => {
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

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <ErrorBoundary
          fallback={() => {
            throw new Error("fallback failed")
          }}
        >
          <Content />
        </ErrorBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["render:"])

    await act(() => {
      name.write("Alice")
    })

    expect(screen.getByRole("heading", { name: "Alice" })).toBeInTheDocument()
    expect(log).toStrictEqual(["render:", "render:Alice"])
  })
})

describe("errors", () => {
  it.each([
    {
      kind: "effect",
      create: () => {
        const Fallback = () => {
          useEffect(() => {
            throw new Error("fallback effect failed")
          }, [])
          return <p>inner failed</p>
        }
        return <Fallback />
      },
    },
    {
      kind: "ref",
      create: () => (
        <p
          ref={(element) => {
            if (element !== null) {
              throw new Error("fallback ref failed")
            }
          }}
        >
          inner failed
        </p>
      ),
    },
    {
      kind: "binding",
      create: () => {
        const title: ReadableSignal<string> = {
          read() {
            throw new Error("fallback binding failed")
          },
        }
        return <p title={title}>inner failed</p>
      },
    },
  ])("routes a fallback $kind failure to the enclosing boundary", async ({ create }) => {
    const Broken = () => {
      throw new Error("content failed")
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>outer failed</p>}>
        <ErrorBoundary fallback={create()}>
          <Broken />
        </ErrorBoundary>
      </ErrorBoundary>,
    )

    await act()

    expect(screen.getByText("outer failed")).toBeInTheDocument()
    expect(screen.queryByText("inner failed")).not.toBeInTheDocument()
  })
})

describe("event-handler", () => {
  it("retries unchanged content when a fallback button calls reset", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const failure = new Error("Not ready.")
    let available = false

    const Content = () => {
      log.push("render")

      if (!available) {
        throw failure
      }

      return <p>ready</p>
    }

    render(
      <ErrorBoundary
        fallback={({ error, reset }) => (
          <>
            <p role="alert">{String(error)}</p>
            <button type="button" onClick={reset}>
              Retry
            </button>
          </>
        )}
      >
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.queryByText("ready")).not.toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("Error: Not ready.")
    expect(log).toStrictEqual(["render"])

    await user.click(screen.getByRole("button", { name: "Retry" }))

    expect(screen.queryByText("ready")).not.toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("Error: Not ready.")
    expect(log).toStrictEqual(["render", "render"])

    available = true
    await user.click(screen.getByRole("button", { name: "Retry" }))

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument()
    expect(log).toStrictEqual(["render", "render", "render"])
  })
})
