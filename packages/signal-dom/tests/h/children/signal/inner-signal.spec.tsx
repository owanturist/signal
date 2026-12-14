import { type ReadableSignal, Signal } from "@owanturist/signal"
import type { Node } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

const SELF_REFERENTIAL_SIGNAL_CHILD_ERROR = new Error("A signal child cannot contain itself.")

describe("replacement", () => {
  it("allows a replacement wrapper to retain a previously rendered nested source", async () => {
    const inner = Signal("first")
    const source = Signal<Node>()
    const wrapper = Signal<Node>()

    source.write(inner)
    wrapper.write(inner)

    const { act } = render(<p>{source}</p>)

    expect(screen.getByText("first")).toBeInTheDocument()

    await act(() => source.write(wrapper))

    expect(screen.getByText("first")).toBeInTheDocument()

    await act(() => inner.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
  })

  it("follows nested signals and replaces the inner subscription", async () => {
    const log: Array<string> = []

    const first = Signal("first")
    const second = Signal("second")
    const firstNode: ReadableSignal<string> = {
      read(monitor) {
        log.push("first")

        return first.read(monitor)
      },
    }
    const secondNode: ReadableSignal<string> = {
      read(monitor) {
        log.push("second")

        return second.read(monitor)
      },
    }
    const source = Signal<Node>()

    source.write(firstNode)

    const { act } = render(<output aria-label="Value">{source}</output>)

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
    expect(log).toStrictEqual(["first"])

    await act(() => {
      first.write("updated")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("updated")
    expect(log).toStrictEqual(["first", "first"])

    await act(() => {
      source.write(secondNode)
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
    expect(log).toStrictEqual(["first", "first", "second"])

    await act(() => {
      first.write("stale")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
    expect(log).toStrictEqual(["first", "first", "second"])

    await act(() => {
      second.write("latest")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("latest")
    expect(log).toStrictEqual(["first", "first", "second", "second"])
  })
})

describe("initial", () => {
  it("allows sibling consumers to share the same nested source", async () => {
    const inner = Signal("first")
    const source = Signal<Node>()
    source.write(inner)

    const { act } = render(
      <p>
        {source}|{source}
      </p>,
    )

    expect(screen.getByText("first|first")).toBeInTheDocument()

    await act(() => inner.write("second"))

    expect(screen.getByText("second|second")).toBeInTheDocument()
  })

  it.each(["direct", "indirect"] as const)(
    "rejects a %s cycle without overflowing the stack",
    (shape) => {
      const first = Signal<Node>()
      const second = Signal<Node>()
      const value = { direct: first, indirect: second }[shape]

      first.write(value)
      second.write(first)

      expect(() => render(<p>{first}</p>)).toThrow(SELF_REFERENTIAL_SIGNAL_CHILD_ERROR)
    },
  )
})
