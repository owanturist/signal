import { type Component, SuspenseBoundary, lazy, memo } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("construction", () => {
  it("uses an explicit display name and allows an independent override", () => {
    const Status = () => null
    Status.displayName = "Connection status"

    const Wrapped = memo(Status)

    expect(Wrapped.displayName).toBe("memo(Connection status)")

    Wrapped.displayName = "Custom status"

    expect(Wrapped.displayName).toBe("Custom status")
    expect(Status.displayName).toBe("Connection status")
  })

  it("falls back to the function name when displayName is undefined", () => {
    const Status: Component = () => null
    Status.displayName = undefined

    expect(memo(Status)).toHaveProperty("displayName", "memo(Status)")
  })

  it("allows overriding the generic display name of an anonymous component", () => {
    const Content = memo(
      () => null,
      () => true,
    )

    expect(Content.displayName).toBe("Memo")

    Content.displayName = "Content"

    expect(Content.displayName).toBe("Content")
  })

  it("captures the lazy wrapper's display name when memo is called", async () => {
    const Panel = () => null
    const LazyPanel = lazy(() => Promise.resolve({ default: Panel }))
    const Content = memo(LazyPanel)

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(Content.displayName).toBe("memo(Lazy)")

    await act(async () => {
      await Promise.resolve()
    })

    expect(LazyPanel.displayName).toBe("lazy(Panel)")
    expect(Content.displayName).toBe("memo(Lazy)")
    expect(memo(LazyPanel).displayName).toBe("memo(lazy(Panel))")
  })

  it("keeps the wrapper name when lazy reveals static JSX", async () => {
    const Content = memo(lazy(() => Promise.resolve({ panel: <p>settings</p> }), "panel"))

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(Content.displayName).toBe("memo(lazy(panel))")

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe("memo(lazy(panel))")
  })
})
