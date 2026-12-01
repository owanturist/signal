import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"

import { render } from "../../../helpers"

it("settles bound properties before running effects", () => {
  const log: Array<string> = []

  const title = Signal("first")

  const App = () => {
    log.push("render")

    useEffect(() => {
      use(title)
      log.push(screen.getByRole("region", { name: "Preview" }).title ?? "")
    }, [])

    return <section aria-label="Preview" title={title} />
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("first")
  expect(log).toStrictEqual(["render", "first"])

  act(() => {
    title.write("second")
  })

  expect(screen.getByRole("region", { name: "Preview" }).title).toBe("second")
  expect(log).toStrictEqual(["render", "first", "second"])

  unmount()
})

it("flushes signal bindings independently in separate roots", () => {
  const title = Signal("first")

  const first = render(<section aria-label="Preview" title={title} />)

  expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("first")

  const second = render(<section aria-label="Preview" title={title} />)

  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("first")

  first.act(() => {
    title.write("second")
  })

  expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("second")
  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("first")

  second.act(() => undefined)

  expect(within(first.container).getByRole("region", { name: "Preview" }).title).toBe("second")
  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("second")

  second.act(() => {
    first.unmount()
    title.write("third")
  })

  expect(first.container.childNodes).toHaveLength(0)
  expect(within(second.container).getByRole("region", { name: "Preview" }).title).toBe("third")

  second.unmount()
})
