import {
  type Component,
  type Node,
  Suspense,
  SuspenseBoundary,
  type SuspenseBoundaryProps,
  type SuspenseProps,
} from "@owanturist/signal-dom"

describe("identity", () => {
  it("exports SuspenseBoundary under the Suspense alias", () => {
    expect(Suspense).toBe(SuspenseBoundary)
  })
})

describe("public-types", () => {
  it("shares the props type between both exports", () => {
    expectTypeOf<SuspenseProps>().toEqualTypeOf<SuspenseBoundaryProps>()
    expectTypeOf<typeof SuspenseBoundary>().toEqualTypeOf<Component<SuspenseBoundaryProps>>()
    expectTypeOf<typeof Suspense>().toEqualTypeOf<Component<SuspenseProps>>()
  })

  it("requires a fallback", () => {
    const missing = (
      // @ts-expect-error a suspense boundary requires a fallback
      <SuspenseBoundary />
    )
    const childrenOnly = (
      // @ts-expect-error children do not replace the required fallback
      <SuspenseBoundary>Content</SuspenseBoundary>
    )

    expectTypeOf([missing, childrenOnly]).toExtend<Node>()
  })

  it("accepts renderable fallback values", () => {
    expectTypeOf<SuspenseBoundaryProps["fallback"]>().toEqualTypeOf<Node>()
    expectTypeOf(<SuspenseBoundary fallback={<p>Loading</p>} />).toExtend<Node>()
  })

  it("accepts optional renderable children", () => {
    expectTypeOf<SuspenseBoundaryProps["children"]>().toEqualTypeOf<Node>()
    expectTypeOf(<SuspenseBoundary fallback="Loading" />).toExtend<Node>()
    expectTypeOf(
      <SuspenseBoundary fallback="Loading">
        <p>Content</p>
      </SuspenseBoundary>,
    ).toExtend<Node>()
  })

  it("rejects fallback callbacks", () => {
    const invalid = (
      <SuspenseBoundary
        // @ts-expect-error fallback must be a renderable value rather than a callback
        fallback={() => <p>Loading</p>}
      />
    )

    expectTypeOf(invalid).toExtend<Node>()
  })

  it("rejects promise children", () => {
    const invalid = (
      <SuspenseBoundary fallback="Loading">
        {/* @ts-expect-error promises must be read before rendering them */}
        {Promise.resolve("Content")}
      </SuspenseBoundary>
    )

    expectTypeOf(invalid).toExtend<Node>()
  })
})
