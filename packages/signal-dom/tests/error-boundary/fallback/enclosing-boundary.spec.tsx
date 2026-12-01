import { Signal } from "@owanturist/signal"
import { ErrorBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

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
