import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("retries failed content when its parent supplies changed props", () => {
  const log: Array<string> = []

  const version = Signal(0)

  const Content = ({ value }: { value: number }) => {
    log.push(`render:${value}`)

    if (value === 0) {
      throw new Error("failed")
    }

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <p>ready</p>
  }

  const App = () => {
    const value = use(version)

    return (
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content value={value} />
      </ErrorBoundary>
    )
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0"])

  act(() => {
    version.write(1)
  })

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0", "render:1", "start"])

  unmount()

  expect(log).toStrictEqual(["render:0", "render:1", "start", "stop"])
})

it("keeps failed-render dependencies through fallback updates and starts effects only on recovery", () => {
  const log: Array<string> = []

  const name = Signal("")
  const label = Signal("failed")

  const Content = () => {
    const value = use(name)

    log.push(`render:${value}`)

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    if (value === "") {
      throw new Error("name required")
    }

    return <h1>{value}</h1>
  }

  const Fallback = () => <p>{use(label)}</p>

  const { act, unmount } = render(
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
  expect(log).toStrictEqual(["render:", "render:Alice", "start"])

  act(() => {
    name.write("")
  })

  expect(screen.getByText("enter a name")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:", "render:Alice", "start", "render:", "stop"])

  act(() => {
    name.write("Bob")
  })

  expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
  expect(log).toStrictEqual([
    "render:",
    "render:Alice",
    "start",
    "render:",
    "stop",
    "render:Bob",
    "start",
  ])

  unmount()

  expect(log).toStrictEqual([
    "render:",
    "render:Alice",
    "start",
    "render:",
    "stop",
    "render:Bob",
    "start",
    "stop",
  ])

  act(() => {
    name.write("Carol")
  })

  expect(log).toStrictEqual([
    "render:",
    "render:Alice",
    "start",
    "render:",
    "stop",
    "render:Bob",
    "start",
    "stop",
  ])
})

it("replaces failed-render dependencies when a retry fails through a different branch", () => {
  const log: Array<string> = []

  const branch = Signal("first")
  const first = Signal("")
  const second = Signal("")

  const Content = () => {
    const key = use(branch)
    const value = use(key === "first" ? first : second)

    log.push(`${key}:${value}`)

    if (value === "") {
      throw new Error(`${key} missing`)
    }

    return <h1>{value}</h1>
  }

  const { act } = render(
    <ErrorBoundary fallback={<p>failed</p>}>
      <Content />
    </ErrorBoundary>,
  )

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["first:"])

  act(() => {
    branch.write("second")
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["first:", "second:"])

  act(() => {
    first.write("Alice")
  })

  expect(screen.getByText("failed")).toBeInTheDocument()
  expect(log).toStrictEqual(["first:", "second:"])

  act(() => {
    second.write("Bob")
  })

  expect(screen.getByRole("heading", { name: "Bob" })).toBeInTheDocument()
  expect(log).toStrictEqual(["first:", "second:", "second:Bob"])
})
