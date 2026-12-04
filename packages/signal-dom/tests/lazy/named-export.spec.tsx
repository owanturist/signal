import { type Node, SuspenseBoundary, lazy } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("initial", () => {
  it("renders the selected export without requiring a default", async () => {
    const log: Array<string> = []

    const LazyContent = lazy(() => import("../fixtures/lazy-named"), "NamedContent")

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent log={log} />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      await import("../fixtures/lazy-named")
    })

    expect(screen.getByText("lazy content")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])
  })

  it("checks export names and infers props from the selected component", async () => {
    const Named = ({ label }: { label: string }) => <p>{label}</p>

    const load = () => Promise.resolve({ named: Named, version: 1 })
    const LazyNamed = lazy(load, "named")

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyNamed label="named" />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByText("named")).toBeInTheDocument()

    expectTypeOf(LazyNamed).parameter(0).toExtend<{ label: string }>()

    const selectNamed = lazy<Awaited<ReturnType<typeof load>>, "named">
    expectTypeOf(selectNamed).returns.parameter(0).toEqualTypeOf<{ label: string }>()

    lazy(
      load,
      // @ts-expect-error the module does not export this name
      "Missing",
    )
    lazy(
      load,
      // @ts-expect-error the selected export must be a component or JSX element
      "version",
    )
    lazy(
      // @ts-expect-error a module without a default export requires an export name
      () => import("../fixtures/lazy-named"),
    )

    const _wrong = (
      <LazyNamed
        // @ts-expect-error selected component props retain their types
        label={1}
      />
    )
    const _missing = (
      // @ts-expect-error selected component props remain required
      <LazyNamed />
    )
    const _other = (
      <LazyNamed
        label="named"
        // @ts-expect-error the selected component rejects undeclared props
        count={1}
      />
    )

    expectTypeOf([_wrong, _missing, _other]).toExtend<Node>()
  })
})
