import { type ReadableSignal, Signal } from "@owanturist/signal"
import { type Child, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("replaces signal children before pending writes and disconnects removed children", () => {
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
  const selected = Signal<Child>()

  selected.write(firstChild)

  const App = () => {
    log.push("render")

    return <output aria-label="Value">{use(selected)}</output>
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
  expect(log).toStrictEqual(["render", "first"])

  act(() => {
    first.write("stale")
    selected.write(secondChild)
    second.write("updated")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("updated")
  expect(log).toStrictEqual(["render", "first", "render", "second"])

  act(() => {
    first.write("ignored")
    second.write("latest")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("latest")
  expect(log).toStrictEqual(["render", "first", "render", "second", "second"])

  act(() => {
    second.write("stale")
    selected.write("plain")
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("plain")
  expect(log).toStrictEqual(["render", "first", "render", "second", "second", "render"])

  act(() => {
    second.write("ignored")
    selected.write(firstChild)
  })

  expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("ignored")
  expect(log).toStrictEqual([
    "render",
    "first",
    "render",
    "second",
    "second",
    "render",
    "render",
    "first",
  ])

  act(() => {
    first.write("pending")
    unmount()
  })

  expect(screen.queryByRole("status", { name: "Value" })).not.toBeInTheDocument()
  expect(log).toStrictEqual([
    "render",
    "first",
    "render",
    "second",
    "second",
    "render",
    "render",
    "first",
  ])

  act(() => {
    first.write("after unmount")
  })

  expect(log).toStrictEqual([
    "render",
    "first",
    "render",
    "second",
    "second",
    "render",
    "render",
    "first",
  ])
})
