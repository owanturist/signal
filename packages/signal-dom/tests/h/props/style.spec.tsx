import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("update", () => {
  it("replaces style objects and CSS text while clearing obsolete properties", () => {
    const style = Signal<unknown>({
      width: 20,
      opacity: 0.5,
      backgroundColor: "red",
      "--color": "blue",
    })

    const App = () => <section aria-label="Preview" style={use(style)} />

    const { act, unmount } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("20px")
    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")
    expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("red")
    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
      "blue",
    )

    act(() => {
      style.write({ width: 0, "--color": "green" })
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("0px")
    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
      "green",
    )

    act(() => {
      style.write("color: purple;")
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("purple")
    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

    act(() => {
      style.write({ height: 10 })
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")
    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")

    unmount()
  })
})

describe("removal", () => {
  it("clears styles when the style value becomes null", () => {
    const style = Signal<{ height: number } | null>({ height: 10 })

    const App = () => <section aria-label="Preview" style={use(style)} />

    const { act } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")

    act(() => {
      style.write(null)
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.cssText).toBe("")
  })
})

describe("input-contract", () => {
  it("serializes raw numeric custom properties and updates SVG styles", () => {
    const count = Signal(2)

    const App = () => (
      <>
        <section aria-label="Preview" style={{ "--count": use(count) }} />
        <svg
          role="img"
          aria-label="Shape"
          style={{ opacity: use(count) / 10, "--count": use(count) }}
        />
      </>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--count")).toBe(
      "2",
    )
    expect(screen.getByRole("img", { name: "Shape" }).style.opacity).toBe("0.2")
    expect(screen.getByRole("img", { name: "Shape" }).style.getPropertyValue("--count")).toBe("2")

    act(() => count.write(3))

    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--count")).toBe(
      "3",
    )
    expect(screen.getByRole("img", { name: "Shape" }).style.opacity).toBe("0.3")
    expect(screen.getByRole("img", { name: "Shape" }).style.getPropertyValue("--count")).toBe("3")
  })
})
