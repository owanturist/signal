// biome-ignore-all lint/style/useNamingConvention: Provider is the public JSX component property under test
import { type Node, createContext, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

const MISSING_REFERENCED_CONTEXT_PROVIDER_ERROR = new Error(
  'Required context "Provider" has no matching provider.',
)
const MISSING_BOUNDARY_PROVIDER_ERROR = new Error(
  'Required context "Boundary" has no matching provider.',
)
const MISSING_BOUNDARY_STATE_PROVIDER_ERROR = new Error(
  'Required context "BoundaryState" has no matching provider.',
)

describe("component-render", () => {
  it("reads the associated context from a plain object", () => {
    const Provider = createContext("fallback")
    const reference = { Provider }

    const Content = ({ name }: { name: string }) => (
      <output aria-label={name}>{use(reference)}</output>
    )

    render(
      <>
        <Content name="Outside the provider" />
        <Provider value="provided">
          <Content name="Inside the provider" />
        </Provider>
      </>,
    )

    expect(screen.getByRole("status", { name: "Outside the provider" })).toHaveTextContent(
      "fallback",
    )
    expect(screen.getByRole("status", { name: "Inside the provider" })).toHaveTextContent(
      "provided",
    )
  })

  it("reads the wrapper's context without invoking the wrapper", () => {
    const log: Array<string> = []

    const BoundaryValue = createContext("fallback")

    const Boundary = ({ label, children }: { label: string; children?: Node }) => {
      log.push("provider")
      return <BoundaryValue value={label}>{children}</BoundaryValue>
    }

    Boundary.Provider = BoundaryValue

    const Content = ({ name }: { name: string }) => (
      <output aria-label={name}>{use(Boundary)}</output>
    )

    render(
      <>
        <Content name="Outside the providers" />
        <BoundaryValue value="native">
          <Content name="Inside the direct provider" />
        </BoundaryValue>
        <Boundary label="provided">
          <Content name="Inside the wrapper" />
        </Boundary>
      </>,
    )

    expect(screen.getByRole("status", { name: "Outside the providers" })).toHaveTextContent(
      "fallback",
    )
    expect(screen.getByRole("status", { name: "Inside the direct provider" })).toHaveTextContent(
      "native",
    )
    expect(screen.getByRole("status", { name: "Inside the wrapper" })).toHaveTextContent("provided")
    expect(log).toStrictEqual(["provider"])
  })

  it("reads a directly provided required context through its alias", () => {
    const BoundaryValue = createContext<string>()

    const Boundary = ({ children }: { children?: Node }) => (
      <BoundaryValue value="provided">{children}</BoundaryValue>
    )
    Boundary.Provider = BoundaryValue

    const Content = () => <p>{use(Boundary)}</p>

    render(
      <BoundaryValue value="plain">
        <Content />
      </BoundaryValue>,
    )

    expect(screen.getByText("plain")).toBeInTheDocument()
  })

  it("reads the same nearest optional provider through the context and alias", () => {
    const BoundaryValue = createContext("fallback")

    const Boundary = ({ label, children }: { label: string; children?: Node }) => (
      <BoundaryValue value={label}>{children}</BoundaryValue>
    )
    Boundary.Provider = BoundaryValue

    const Content = ({ name }: { name: string }) => (
      <output aria-label={name}>
        {use(Boundary)}:{use(BoundaryValue)}
      </output>
    )

    render(
      <BoundaryValue value="plain">
        <Content name="Direct provider" />
        <Boundary label="outer">
          <Content name="Outer wrapper" />
          <Boundary label="inner">
            <Content name="Inner wrapper" />
          </Boundary>
        </Boundary>
      </BoundaryValue>,
    )

    expect(screen.getByRole("status", { name: "Direct provider" })).toHaveTextContent("plain:plain")
    expect(screen.getByRole("status", { name: "Outer wrapper" })).toHaveTextContent("outer:outer")
    expect(screen.getByRole("status", { name: "Inner wrapper" })).toHaveTextContent("inner:inner")
  })

  it("reads the same nearest required provider through the context and alias", () => {
    const BoundaryValue = createContext<string>()

    const Boundary = ({ children }: { children?: Node }) => (
      <BoundaryValue value="wrapped">{children}</BoundaryValue>
    )
    Boundary.Provider = BoundaryValue

    const Content = () => (
      <p>
        {use(Boundary)}:{use(BoundaryValue)}
      </p>
    )

    render(
      <BoundaryValue value="outer">
        <BoundaryValue value="inner">
          <Content />
        </BoundaryValue>
      </BoundaryValue>,
    )

    expect(screen.getByText("inner:inner")).toBeInTheDocument()
  })

  it("throws when the required context behind an alias has no provider", () => {
    const Provider = createContext<string>()
    const reference = { Provider }

    const Content = () => <p>{use(reference)}</p>

    expect(() => render(<Content />)).toThrow(MISSING_REFERENCED_CONTEXT_PROVIDER_ERROR)
  })

  it.each([
    {
      name: "the wrapper's display name when both names are set",
      displayName: "Boundary",
      error: MISSING_BOUNDARY_PROVIDER_ERROR,
    },
    {
      name: "the context's display name when the wrapper is unnamed",
      displayName: undefined,
      error: MISSING_BOUNDARY_STATE_PROVIDER_ERROR,
    },
  ])("uses $name for a missing provider", ({ displayName, error }) => {
    const Provider = createContext<string>()
    Provider.displayName = "BoundaryState"

    const Boundary = Object.assign(() => null, { Provider, displayName })

    const Content = () => <p>{use(Boundary)}</p>

    expect(() => render(<Content />)).toThrow(error)
  })

  it("uses the wrapper's function name when its display name is unset", () => {
    const Provider = createContext<string>()
    const Boundary = () => null
    Boundary.Provider = Provider

    const Content = () => <p>{use(Boundary)}</p>

    expect(() => render(<Content />)).toThrow(MISSING_BOUNDARY_PROVIDER_ERROR)
  })
})

describe("public-types", () => {
  it("extracts the context value from a plain object's provider", () => {
    const Provider = createContext<string>()
    const reference = { Provider }
    const optionalReference = { Provider: createContext<string>(undefined) }

    const Content = () => {
      expectTypeOf(use(reference)).toEqualTypeOf<string>()
      expectTypeOf(use(optionalReference)).toEqualTypeOf<string | undefined>()
      return null
    }

    expectTypeOf(<Content />).toExtend<Node>()
  })

  it("extracts the context value independently of the component's props", () => {
    const Value = createContext<string>()

    const Provider = Object.assign(
      ({ count }: { count: number }) => <Value value={String(count)} />,
      { Provider: Value },
    )

    const Content = () => {
      expectTypeOf(use(Provider)).toEqualTypeOf<string>()
      return null
    }

    expectTypeOf(<Provider count={1} />).toExtend<Node>()
    expectTypeOf(<Content />).toExtend<Node>()

    const wrong = (
      <Provider
        // @ts-expect-error component props remain independent of the context value type
        count="one"
      />
    )

    expectTypeOf(wrong).toExtend<Node>()
  })

  it("infers the context value for a reference that also matches the reader signature", () => {
    const Provider = createContext("fallback")
    const Boundary = Object.assign(() => null, { Provider })

    const Content = () => {
      expectTypeOf(use(Boundary)).toEqualTypeOf<string>()
      return null
    }

    expectTypeOf(<Content />).toExtend<Node>()
  })
})
