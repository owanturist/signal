import { SuspenseBoundary, lazy } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("roots", () => {
  it.each([
    {
      export: "default",
      create: () => lazy(() => import("../fixtures/lazy")),
      settle: () => import("../fixtures/lazy"),
    },
    {
      export: "named",
      create: () => lazy(() => import("../fixtures/lazy-named"), "NamedContent"),
      settle: () => import("../fixtures/lazy-named"),
    },
  ])("cleans the loaded $export component's effects on unmount", async ({ create, settle }) => {
    const log: Array<string> = []

    const LazyContent = create()

    const { act, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <LazyContent log={log} />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      await settle()
    })

    expect(screen.getByText("lazy content")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])

    unmount()

    expect(log).toStrictEqual(["start", "stop"])
  })
})
