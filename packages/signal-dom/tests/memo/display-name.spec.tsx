import { SuspenseBoundary, lazy, memo } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("construction", () => {
  it("keeps a separate display name from the wrapped component", () => {
    const Status = () => null
    Status.displayName = "Connection status"

    const Wrapped = memo(Status)

    expect(Wrapped.displayName).toBe("Wrapped")

    Wrapped.displayName = "Custom status"

    expect(Wrapped.displayName).toBe("Custom status")
    expect(Status.displayName).toBe("Connection status")
  })

  it("uses Memo when no name was generated", () => {
    const Status = () => null

    expect(memo(Status).displayName).toBe("Memo")
  })

  it("uses the generated name for an anonymous component and allows an override", () => {
    const Content = memo(
      () => null,
      () => true,
    )

    expect(Content.displayName).toBe("Content")

    Content.displayName = "Custom content"

    expect(Content.displayName).toBe("Custom content")
  })

  it("keeps separate generated names when memo wraps lazy", async () => {
    const Panel = () => <p>settings</p>
    const LazyPanel = lazy(() => Promise.resolve({ default: Panel }))
    const Content = memo(LazyPanel)

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(LazyPanel.displayName).toBe("LazyPanel")
    expect(Content.displayName).toBe("Content")

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(LazyPanel.displayName).toBe("LazyPanel")
    expect(Content.displayName).toBe("Content")
  })

  it("keeps the wrapper name when lazy reveals static JSX", async () => {
    const Content = memo(lazy(() => Promise.resolve({ panel: <p>settings</p> }), "panel"))

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(Content.displayName).toBe("Content")

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe("Content")
  })
})
