import { Signal } from "@owanturist/signal"
import { type CSSProperties, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("update", () => {
  it("removes obsolete styles using the previously resolved values", async () => {
    const style = Signal<CSSProperties | string>({
      color: "red",
      width: 10,
    })

    const { act, unmount } = render(<section aria-label="Preview" style={style} />)

    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("red")
    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("10px")

    await act(() => {
      style.write({ color: "blue" })
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("blue")
    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

    await act(() => {
      style.write("opacity: 0.5")
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")

    unmount()
  })
})

describe("replacement", () => {
  it("clears the resolved CSS text and disconnects a replaced binding", async () => {
    const bound = Signal(true)
    const style = Signal<string | undefined>("opacity: 0.5")

    const App = () => <section aria-label="Preview" style={use(bound) ? style : { height: 5 }} />

    const { act } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")
    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("")

    await act(() => {
      bound.write(false)
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")

    await act(() => {
      style.write(undefined)
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("5px")
  })
})
