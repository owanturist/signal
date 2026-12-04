import { SuspenseBoundary, lazy } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("uses Lazy when a default export has no generated name", () => {
    expect(lazy(() => Promise.resolve({ default: <p>settings</p> })).displayName).toBe("Lazy")
  })

  it("keeps the generated name after an explicitly selected default JSX export loads", async () => {
    const Content = lazy(() => Promise.resolve({ default: <p>settings</p> }), "default")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(Content.displayName).toBe("Content")

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe("Content")
  })

  it("keeps the generated name after the default component loads", async () => {
    const Panel = () => <p>settings</p>
    const Content = lazy(() => Promise.resolve({ default: Panel }))

    expect(Content.displayName).toBe("Content")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(Content.displayName).toBe("Content")

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe("Content")
  })

  it("uses the export name when a named export has no generated name", () => {
    expect(lazy(() => Promise.resolve({ panel: <p>settings</p> }), "panel").displayName).toBe(
      "lazy(panel)",
    )
  })

  it("keeps generated names after default and named memo exports load", async () => {
    const load = () => import("../fixtures/lazy-memo")
    const DefaultPanel = lazy(load)
    const NamedPanel = lazy(load, "ProfilePanel")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <DefaultPanel />
        <NamedPanel />
      </SuspenseBoundary>,
    )

    expect(DefaultPanel.displayName).toBe("DefaultPanel")
    expect(NamedPanel.displayName).toBe("NamedPanel")

    await act(async () => {
      await load()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(screen.getByText("profile")).toBeInTheDocument()
    expect(DefaultPanel.displayName).toBe("DefaultPanel")
    expect(NamedPanel.displayName).toBe("NamedPanel")
  })
})

describe("update", () => {
  it("keeps a separate display name from the loaded component", async () => {
    const Status = () => null
    Status.displayName = "Connection status"

    const Wrapped = lazy(() => Promise.resolve({ default: Status }))

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Wrapped />
      </SuspenseBoundary>,
    )

    expect(Wrapped.displayName).toBe("Wrapped")

    await act(async () => {
      await Promise.resolve()
    })

    expect(Wrapped.displayName).toBe("Wrapped")

    Wrapped.displayName = "Custom status"

    expect(Wrapped.displayName).toBe("Custom status")
    expect(Status.displayName).toBe("Connection status")
  })

  it("keeps an explicit name set before loading completes", async () => {
    const Panel = () => <p>settings</p>
    const Content = lazy(() => Promise.resolve({ default: Panel }))

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(Content.displayName).toBe("Content")

    Content.displayName = "Custom settings"

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe("Custom settings")
  })
})
