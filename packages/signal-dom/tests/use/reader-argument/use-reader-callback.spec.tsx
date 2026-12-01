import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("shares the caller monitor across nested readers and subsequent reads", () => {
  const log: Array<number> = []

  const first = Signal(1)
  const second = Signal(2)
  const tail = Signal(0)

  const Content = () => {
    const current = use((monitor) => monitor)
    const sum = use((outer) =>
      use((inner) => {
        expect(outer).toBe(current)
        expect(inner).toBe(outer)
        return first.read(inner) + second.read(inner)
      }),
    )
    const value = sum + use(tail)
    log.push(value)
    return <p>{value}</p>
  }

  const { act } = render(<Content />)

  expect(screen.getByText("3")).toBeInTheDocument()
  expect(log).toStrictEqual([3])

  act(() => {
    first.write(3)
  })

  expect(screen.getByText("5")).toBeInTheDocument()
  expect(log).toStrictEqual([3, 5])

  act(() => {
    second.write(4)
  })

  expect(screen.getByText("7")).toBeInTheDocument()
  expect(log).toStrictEqual([3, 5, 7])

  act(() => {
    tail.write(1)
  })

  expect(screen.getByText("8")).toBeInTheDocument()
  expect(log).toStrictEqual([3, 5, 7, 8])
})

it("preserves render tracking after a caught nested failure", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  const failure = new Error("nested reader failed")

  const Content = () => {
    const current = use((monitor) => monitor)
    expect(() =>
      use(() =>
        use(() => {
          throw failure
        }),
      ),
    ).toThrow(failure)
    expect(use((monitor) => monitor)).toBe(current)
    const value = use((monitor) => source.read(monitor))
    log.push(value)
    return <p>{value}</p>
  }

  const { act } = render(<Content />)

  expect(screen.getByText("1")).toBeInTheDocument()
  expect(log).toStrictEqual([1])
  expect(use((current) => current)).toBe(monitor)

  act(() => {
    source.write(2)
  })

  expect(screen.getByText("2")).toBeInTheDocument()
  expect(log).toStrictEqual([1, 2])
})

it("preserves effect tracking after a caught nested failure", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  const failure = new Error("nested reader failed")

  const Content = () => {
    log.push("render")
    useEffect(() => {
      const current = use((monitor) => monitor)
      expect(() =>
        use(() =>
          use(() => {
            throw failure
          }),
        ),
      ).toThrow(failure)
      expect(use((monitor) => monitor)).toBe(current)
      log.push(use((monitor) => source.read(monitor)))
    }, [])
    return null
  }

  const { act } = render(<Content />)

  expect(log).toStrictEqual(["render", 1])
  expect(use((current) => current)).toBe(monitor)

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", 1, 2])
})
