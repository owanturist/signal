import { Suspense, SuspenseBoundary } from "@owanturist/signal-dom"

it("exports SuspenseBoundary under the Suspense alias", () => {
  expect(Suspense).toBe(SuspenseBoundary)
})
