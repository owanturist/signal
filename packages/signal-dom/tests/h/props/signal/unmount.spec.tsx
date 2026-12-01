import { type ReadableSignal, Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("discards pending writes when the element leaves its branch", () => {
  const log: Array<string> = []

  const active = Signal(true)
  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const App = () => (use(active) ? <section aria-label="Preview" title={title} /> : null)

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["read"])

  const element = screen.getByRole("region", { name: "Preview" })

  act(() => {
    source.write("pending")
    active.write(false)
  })

  expect(screen.queryByRole("region", { name: "Preview" })).toBeNull()
  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  act(() => {
    source.write("ignored")
  })

  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])

  act(() => {
    active.write(true)
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("ignored")
  expect(screen.getByRole("region", { name: "Preview" })).not.toBe(element)
  expect(log).toStrictEqual(["read", "read"])

  unmount()
})

it("disconnects bindings and discards pending writes", async () => {
  const log: Array<string> = []

  const source = Signal("first")
  const title: ReadableSignal<string> = {
    read(monitor) {
      log.push("read")

      return source.read(monitor)
    },
  }

  const { act, container, unmount } = render(<section aria-label="Preview" title={title} />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["read"])

  const element = screen.getByRole("region", { name: "Preview" })

  act(() => {
    source.write("pending")
    unmount()
    source.write("ignored")
  })
  await Promise.resolve()

  expect(container.childNodes).toHaveLength(0)
  expect(element?.title).toBe("first")
  expect(log).toStrictEqual(["read"])
})
