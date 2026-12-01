import { SuspenseBoundary, lazy } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("shows the fallback until the imported component mounts", async () => {
  const log: Array<string> = []

  const LazyContent = lazy(() => import("../../fixtures/lazy"))

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyContent log={log} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    await import("../../fixtures/lazy")
  })

  expect(screen.getByText("lazy content")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  unmount()

  expect(log).toStrictEqual(["start", "stop"])
})
