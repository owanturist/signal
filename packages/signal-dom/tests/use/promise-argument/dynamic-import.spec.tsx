import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("fulfillment", () => {
  it("reads a caller-cached dynamic import and renders its component with hooks", async () => {
    const log: Array<string> = []

    const module = import("../../fixtures/lazy")

    const Content = () => {
      const { default: LazyContent } = use(module)

      log.push("render")

      return <LazyContent log={log} />
    }

    const { act, unmount } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual([])

    await act(async () => {
      await module
    })

    expect(screen.getByText("lazy content")).toBeInTheDocument()
    expect(log).toStrictEqual(["render", "start"])

    unmount()
  })
})
