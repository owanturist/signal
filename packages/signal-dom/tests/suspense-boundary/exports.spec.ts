import { Suspense, SuspenseBoundary } from "@owanturist/signal-dom"

describe("identity", () => {
  it("exports SuspenseBoundary under the Suspense alias", () => {
    expect(Suspense).toBe(SuspenseBoundary)
  })
})
