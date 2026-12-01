import { type ReadableSignal, Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("replaces bindings before processing pending writes from the previous signal", () => {
  const log: Array<string> = []

  const active = Signal(true)
  const first = Signal("first")
  const second = Signal("second")
  const firstTitle: ReadableSignal<string> = {
    read(monitor) {
      log.push("first")

      return first.read(monitor)
    },
  }
  const secondTitle: ReadableSignal<string> = {
    read(monitor) {
      log.push("second")

      return second.read(monitor)
    },
  }

  const App = () => <section aria-label="Preview" title={use(active) ? firstTitle : secondTitle} />

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["first"])

  act(() => {
    first.write("stale")
    active.write(false)
    second.write("updated")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
  expect(log).toStrictEqual(["first", "second"])

  act(() => {
    first.write("ignored")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
  expect(log).toStrictEqual(["first", "second"])

  act(() => {
    second.write("latest")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("latest")
  expect(log).toStrictEqual(["first", "second", "second"])

  unmount()
})

it("switches between signals, plain values, and removed props", () => {
  const log: Array<string> = []

  const mode = Signal<"signal" | "plain" | "removed">("signal")
  const title = Signal("bound")

  const App = () => {
    const current = use(mode)

    log.push(current)

    return (
      <section
        aria-label="Preview"
        {...(current === "removed" ? {} : { title: current === "signal" ? title : "plain" })}
      />
    )
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("bound")
  expect(log).toStrictEqual(["signal"])

  act(() => {
    mode.write("plain")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("plain")
  expect(log).toStrictEqual(["signal", "plain"])

  act(() => {
    title.write("updated")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("plain")
  expect(log).toStrictEqual(["signal", "plain"])

  act(() => {
    mode.write("signal")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("updated")
  expect(log).toStrictEqual(["signal", "plain", "signal"])

  act(() => {
    title.write("pending")
    mode.write("removed")
  })

  expect(screen.getByRole("region", { name: "Preview" }).hasAttribute("title")).toBe(false)
  expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

  act(() => {
    title.write("ignored")
  })

  expect(screen.getByRole("region", { name: "Preview" }).hasAttribute("title")).toBe(false)
  expect(log).toStrictEqual(["signal", "plain", "signal", "removed"])

  unmount()
})
