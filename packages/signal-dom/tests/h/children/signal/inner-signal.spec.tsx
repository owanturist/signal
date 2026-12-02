import { type ReadableSignal, Signal } from "@owanturist/signal"
import type { Child } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("replacement", () => {
  it("allows a replacement wrapper to retain a previously rendered nested source", () => {
    const inner = Signal("first")
    const source = Signal<Child>()
    const wrapper = Signal<Child>()

    source.write(inner)
    wrapper.write(inner)

    const { act } = render(<p>{source}</p>)

    expect(screen.getByText("first")).toBeInTheDocument()

    act(() => source.write(wrapper))

    expect(screen.getByText("first")).toBeInTheDocument()

    act(() => inner.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
  })

  it("follows nested signals and replaces the inner subscription", () => {
    const log: Array<string> = []

    const first = Signal("first")
    const second = Signal("second")
    const firstChild: ReadableSignal<string> = {
      read(monitor) {
        log.push("first")

        return first.read(monitor)
      },
    }
    const secondChild: ReadableSignal<string> = {
      read(monitor) {
        log.push("second")

        return second.read(monitor)
      },
    }
    const source = Signal<Child>()

    source.write(firstChild)

    const { act } = render(<output aria-label="Value">{source}</output>)

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
    expect(log).toStrictEqual(["first"])

    act(() => {
      first.write("updated")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("updated")
    expect(log).toStrictEqual(["first", "first"])

    act(() => {
      source.write(secondChild)
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
    expect(log).toStrictEqual(["first", "first", "second"])

    act(() => {
      first.write("stale")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
    expect(log).toStrictEqual(["first", "first", "second"])

    act(() => {
      second.write("latest")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("latest")
    expect(log).toStrictEqual(["first", "first", "second", "second"])
  })
})

describe("initial", () => {
  it("allows sibling consumers to share the same nested source", () => {
    const inner = Signal("first")
    const source = Signal<Child>()
    source.write(inner)

    const { act } = render(
      <p>
        {source}|{source}
      </p>,
    )

    expect(screen.getByText("first|first")).toBeInTheDocument()

    act(() => inner.write("second"))

    expect(screen.getByText("second|second")).toBeInTheDocument()
  })

  it.each(["direct", "indirect"] as const)(
    "rejects a %s cycle without overflowing the stack",
    (shape) => {
      const first = Signal<Child>()
      const second = Signal<Child>()
      const value = { direct: first, indirect: second }[shape]

      first.write(value)
      second.write(first)

      expect(() => render(<p>{first}</p>)).toThrow("A signal child cannot contain itself.")
    },
  )
})
