import { Signal } from "@owanturist/signal"
import { ErrorBoundary, createContext, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("captures a missing required provider and gives the fallback its own environment", () => {
    const Value = createContext<string>()
    const Missing = createContext<string | undefined>()

    const Content = () => use(Missing)

    const Fallback = () => <p>failed:{use(Value)}</p>

    render(
      <Value value="outer">
        <ErrorBoundary fallback={<Fallback />}>
          <Value value="inner">
            <Content />
          </Value>
        </ErrorBoundary>
      </Value>,
    )

    expect(screen.getByText("failed:outer")).toBeInTheDocument()
  })
})

describe("update", () => {
  it("recovers when changed child inputs introduce the missing provider", async () => {
    const Value = createContext<string>()
    const available = Signal(false)

    const Content = () => <p>{use(Value)}</p>

    const App = () => (
      <ErrorBoundary fallback={<p>missing</p>}>
        {use(available) ? (
          <Value value="ready">
            <Content />
          </Value>
        ) : (
          <Content />
        )}
      </ErrorBoundary>
    )

    const { act } = render(<App />)

    expect(screen.getByText("missing")).toBeInTheDocument()

    await act(() => available.write(true))

    expect(screen.getByText("ready")).toBeInTheDocument()
  })

  it("retries failed content when its context dependency changes despite unchanged child props", async () => {
    const log: Array<number> = []

    const Value = createContext<number>()
    const value = Signal(0)

    const Content = () => {
      const current = use(Value)
      log.push(current)
      if (current === 0) {
        throw new Error("not ready")
      }
      return <p>ready:{current}</p>
    }

    const App = () => {
      const children = useRef(() => (
        <ErrorBoundary fallback={<p>failed</p>}>
          <Content />
        </ErrorBoundary>
      ))
      return <Value value={use(value)}>{children}</Value>
    }

    const { act } = render(<App />)

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual([0])

    await act(() => value.write(1))

    expect(screen.getByText("ready:1")).toBeInTheDocument()
    expect(log).toStrictEqual([0, 1])
  })

  it("updates fallback-only context without retrying unchanged failed content", async () => {
    const log: Array<string> = []

    const Label = createContext<string>()
    const label = Signal("first")

    const Content = () => {
      log.push("content")
      throw new Error("failed")
    }

    const Fallback = () => <p>{use(Label)}</p>

    const children = (
      <ErrorBoundary fallback={<Fallback />}>
        <Content />
      </ErrorBoundary>
    )

    const App = () => <Label value={use(label)}>{children}</Label>

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])

    await act(() => label.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["content"])
  })
})

describe("enclosing-boundary", () => {
  it("does not leak a failed inner provider into an enclosing fallback", () => {
    const Value = createContext<string>()
    const Missing = createContext<string>()

    const Content = () => {
      throw new Error("failed")
    }

    const InnerFallback = () => use(Missing)

    const OuterFallback = () => <p>failed:{use(Value)}</p>

    render(
      <Value value="outer">
        <ErrorBoundary fallback={<OuterFallback />}>
          <Value value="inner">
            <ErrorBoundary fallback={<InnerFallback />}>
              <Content />
            </ErrorBoundary>
          </Value>
        </ErrorBoundary>
      </Value>,
    )

    expect(screen.getByText("failed:outer")).toBeInTheDocument()
  })
})
