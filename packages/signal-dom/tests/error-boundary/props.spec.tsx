import {
  type Component,
  ErrorBoundary,
  type ErrorBoundaryFallbackProps,
  type ErrorBoundaryProps,
  type Node,
} from "@owanturist/signal-dom"

describe("public-types", () => {
  it("exposes the component's declared props", () => {
    expectTypeOf<typeof ErrorBoundary>().toEqualTypeOf<Component<ErrorBoundaryProps>>()
  })

  it("requires a fallback", () => {
    const missing = (
      // @ts-expect-error a fallback is required
      <ErrorBoundary />
    )
    const childrenOnly = (
      // @ts-expect-error children do not replace the required fallback
      <ErrorBoundary>Content</ErrorBoundary>
    )

    expectTypeOf([missing, childrenOnly]).toExtend<Node>()
  })

  it("accepts renderable fallback values", () => {
    expectTypeOf<ErrorBoundaryProps["fallback"]>().toEqualTypeOf<
      Node | ((props: ErrorBoundaryFallbackProps) => Node)
    >()
    expectTypeOf(<ErrorBoundary fallback={<p>Failed</p>} />).toExtend<Node>()
    expectTypeOf(<ErrorBoundary fallback="Failed" />).toExtend<Node>()
    expectTypeOf(<ErrorBoundary fallback={null} />).toExtend<Node>()
  })

  it("accepts optional renderable children", () => {
    expectTypeOf<ErrorBoundaryProps["children"]>().toEqualTypeOf<Node>()
    expectTypeOf(<ErrorBoundary fallback="Failed" />).toExtend<Node>()
    expectTypeOf(
      <ErrorBoundary fallback="Failed">
        <p>Content</p>
      </ErrorBoundary>,
    ).toExtend<Node>()
  })

  it("infers the error and reset supplied to the fallback callback", () => {
    const boundary = (
      <ErrorBoundary
        fallback={(props) => {
          expectTypeOf(props).toEqualTypeOf<ErrorBoundaryFallbackProps>()
          expectTypeOf(props.error).toEqualTypeOf<unknown>()
          expectTypeOf(props.reset).toEqualTypeOf<() => void>()

          return <p>Failed</p>
        }}
      />
    )

    expectTypeOf(boundary).toExtend<Node>()
  })

  it("rejects fallback callbacks with incompatible props", () => {
    const invalid = (
      <ErrorBoundary
        // @ts-expect-error The fallback callback receives error and reset props.
        fallback={(message: string) => <p>{message}</p>}
      />
    )

    expectTypeOf(invalid).toExtend<Node>()
  })

  it("rejects promise fallbacks", () => {
    const invalid = (
      <ErrorBoundary
        // @ts-expect-error promises must be read before rendering them
        fallback={Promise.resolve("Failed")}
      />
    )

    expectTypeOf(invalid).toExtend<Node>()
  })

  it("rejects children callbacks", () => {
    const invalid = (
      <ErrorBoundary fallback="Failed">
        {
          // @ts-expect-error children must be renderable values rather than callbacks
          () => <p>Content</p>
        }
      </ErrorBoundary>
    )

    expectTypeOf(invalid).toExtend<Node>()
  })
})
