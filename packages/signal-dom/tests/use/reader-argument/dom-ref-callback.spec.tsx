import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("keeps reads untracked on attach and detach", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)

  const Content = () => {
    log.push("render")

    return (
      <p
        ref={() => {
          log.push(
            use((current) => current),
            use((monitor) => source.read(monitor)),
          )
        }}
      >
        ready
      </p>
    )
  }

  const { act, unmount } = render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", monitor, 1])

  unmount()

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1, monitor, 2])
})

it("keeps nested reads untracked on attach and detach", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)

  const Content = () => {
    log.push("render")

    return (
      <p
        ref={() => {
          log.push(
            use((current) => current),
            use(() => use(source)),
          )
        }}
      >
        ready
      </p>
    )
  }

  const { act, unmount } = render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", monitor, 1])

  unmount()

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1, monitor, 2])
})

it("restores untracked reads after a caught nested reader failure", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  const failure = new Error("reader failed")

  const Content = () => {
    log.push("render")
    return (
      <p
        ref={() => {
          expect(() =>
            use(() =>
              use(() => {
                throw failure
              }),
            ),
          ).toThrow(failure)
          log.push(
            use((current) => {
              expect(current).toBe(monitor)
              return source.read(current)
            }),
          )
        }}
      >
        ready
      </p>
    )
  }

  const { act, unmount } = render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", 1])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", 1])

  unmount()

  expect(log).toStrictEqual(["render", 1, 2])
  expect(use((current) => current)).toBe(monitor)
})
