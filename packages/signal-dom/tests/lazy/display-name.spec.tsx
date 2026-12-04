import { SuspenseBoundary, lazy } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("keeps Lazy after an explicitly selected default JSX export loads", async () => {
    const Content = lazy(() => Promise.resolve({ default: <p>settings</p> }), "default")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(Content.displayName).toBe("Lazy")

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe("Lazy")
  })

  it("starts with Lazy and adopts the default component's function name", async () => {
    const Panel = () => null
    const Content = lazy(() => Promise.resolve({ default: Panel }))

    expect(Content.displayName).toBe("Lazy")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(Content.displayName).toBe("Lazy")

    await act(async () => {
      await Promise.resolve()
    })

    expect(Content.displayName).toBe("lazy(Panel)")
  })

  it("starts with the export name and adopts the loaded component's function name", async () => {
    const Settings = () => null
    const Content = lazy(() => Promise.resolve({ panel: Settings }), "panel")

    expect(Content.displayName).toBe("lazy(panel)")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(Content.displayName).toBe("lazy(Settings)")
  })

  it("keeps the export-based name for static JSX", async () => {
    const Content = lazy(() => Promise.resolve({ panel: <p>settings</p> }), "panel")

    expect(Content.displayName).toBe("lazy(panel)")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe("lazy(panel)")
  })

  it("adopts the display names of default and named memo exports", async () => {
    const load = () => import("../fixtures/lazy-memo")
    const DefaultPanel = lazy(load)
    const NamedPanel = lazy(load, "ProfilePanel")

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <DefaultPanel />
        <NamedPanel />
      </SuspenseBoundary>,
    )

    expect(DefaultPanel.displayName).toBe("Lazy")
    expect(NamedPanel.displayName).toBe("lazy(ProfilePanel)")

    await act(async () => {
      await load()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(screen.getByText("profile")).toBeInTheDocument()
    expect(DefaultPanel.displayName).toBe("lazy(memo(Panel))")
    expect(NamedPanel.displayName).toBe("lazy(memo(Profile))")
  })
})

describe("update", () => {
  it("uses an explicit display name and allows an independent override", async () => {
    const Status = () => null
    Status.displayName = "Connection status"

    const Wrapped = lazy(() => Promise.resolve({ default: Status }))

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Wrapped />
      </SuspenseBoundary>,
    )

    expect(Wrapped.displayName).toBe("Lazy")

    await act(async () => {
      await Promise.resolve()
    })

    expect(Wrapped.displayName).toBe("lazy(Connection status)")

    Wrapped.displayName = "Custom status"

    expect(Wrapped.displayName).toBe("Custom status")
    expect(Status.displayName).toBe("Connection status")
  })

  it.each(["Custom settings", "Lazy"])("keeps the explicit name %s after loading", async (name) => {
    const Panel = () => <p>settings</p>
    const Content = lazy(() => Promise.resolve({ default: Panel }))

    const { act } = render(
      <SuspenseBoundary fallback={null}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(Content.displayName).toBe("Lazy")

    Content.displayName = name

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("settings")).toBeInTheDocument()
    expect(Content.displayName).toBe(name)
  })
})
