import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("keeps reads untracked on attach and detach", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  const ref = () => {
    log.push(
      use((current) => current),
      use((monitor) => source.read(monitor)),
    )
  }

  const Content = () => {
    log.push("render")

    return <p ref={ref}>ready</p>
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
  const ref = () => {
    log.push(
      use((current) => current),
      use(() => use(source)),
    )
  }

  const Content = () => {
    log.push("render")

    return <p ref={ref}>ready</p>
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
